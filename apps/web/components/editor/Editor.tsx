'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  AlertTriangle, ArrowLeft, Check, ChevronDown, CloudOff, Download, Eye, FileText, Loader2, PenLine, Redo2, Undo2, X,
} from 'lucide-react';
import { ScaledDocument } from '@/components/cv/ScaledDocument';
import { getTemplate } from '@/templates/registry';
import { newId, type CvLang, type Design, type Education, type Experience, type Level, type ProfileData, type ResumeData } from '@/lib/resume/schema';
import { normaliseResume } from '@/lib/resume/normalise';
import { conventionFor, countryName, sectionOrderFor } from '@/lib/resume/conventions';
import { differsFromOrigin, EDUCATION_FIELDS, EXPERIENCE_FIELDS } from '@/lib/profile/assemble';
import { api } from '@/lib/client/api';
import { INTL } from '@/lib/i18n';
import { useHref, useLocale, useT } from '@/lib/i18n/client';
import { useEditor, type Doc, type SaveState } from './useEditor';
import {
  SectionCard, PersonalForm, SummaryForm, ExperienceForm, EducationForm, SkillsForm, LanguagesForm, CertificationsForm, CustomForm, PrivacyForm,
  sectionsDone, useSectionUi, type SectionId, type Sync,
} from './forms';
import { DesignPanel } from './DesignPanel';
import { AiPanel } from './AiPanel';
import { aiMessages } from './aiMessages';
import { CheckPanel, runChecks, score, type Patch } from './CheckPanel';
import { editorMessages, type EditorMessages } from './editorMessages';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;
type Tab = 'content' | 'ai' | 'design' | 'check';
type Toast = { text: string; action?: { label: string; run: () => void } };

export type EditorProps = {
  id: string | null; // null = playground, nothing is saved
  initial: Doc;
  updatedAt?: string;
  unlocked: boolean;
  credits: number;
  paid?: boolean;
  /** The account's master profile, for "update in profile" and "add from profile". */
  profile?: ProfileData | null;
};

export function Editor({ id, initial, updatedAt, unlocked: initUnlocked, credits: initCredits, paid, profile: initialProfile = null }: EditorProps) {
  const m = useT(editorMessages);
  const ai = useT(aiMessages);
  const locale = useLocale();
  const to = useHref();
  const { doc, update, undo, redo, save, flush, reload, overwrite, canUndo, canRedo } = useEditor(id, initial, updatedAt);
  const [tab, setTab] = useState<Tab>('content');
  const [open, setOpen] = useState<SectionId | null>(initial.data.experience.length ? 'experience' : 'personal');
  const [pages, setPages] = useState(1);
  const [mobilePreview, setMobilePreview] = useState(false);
  const [unlocked, setUnlocked] = useState(initUnlocked);
  const [credits, setCredits] = useState(initCredits);
  const [profile, setProfile] = useState(initialProfile);
  const [toast, setToast] = useState<Toast | null>(!paid ? null : { text: initUnlocked || initCredits > 0 ? m.toast.paid : m.toast.paidPending });
  const say = useCallback((text: string, action?: Toast['action']) => setToast({ text, action }), []);
  const withUndo = useCallback((text: string) => say(text, { label: m.undoAction, run: undo }), [say, undo, m.undoAction]);
  // Drop ?pagamento=…&sessione=… so a reload does not repeat the message.
  useEffect(() => { if (paid) window.history.replaceState(null, '', window.location.pathname); }, [paid]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.action ? 8000 : 5000); return () => clearTimeout(t); }, [toast]);

  const t = getTemplate(doc.design.template);
  // Latest document for async work: a translation started from a toast must
  // not apply to the snapshot the toast was created with.
  const docRef = useRef(doc);
  docRef.current = doc;
  const setData = useCallback((fn: (d: ResumeData) => ResumeData) => update((d) => ({ ...d, data: fn(d.data) })), [update]);
  const setDesign = useCallback((patch: Partial<Design>, coalesce = false) => update((d) => ({ ...d, design: { ...d.design, ...patch } }), { coalesce }), [update]);
  const setLang = useCallback((lang: CvLang) => update((d) => ({ ...d, data: { ...d.data, lang } }), { coalesce: false }), [update]);

  // Adding a photo shows it, when the template has room for one: a photo the
  // user just chose and cannot see looks like a bug.
  const setPersonal = useCallback((fn: (d: ResumeData) => ResumeData) => {
    const before = doc.data.personal.photo;
    const after = fn(doc.data).personal.photo;
    const show = !before && Boolean(after) && t.photo && !doc.design.showPhoto;
    update((d) => {
      const data = fn(d.data);
      return { ...d, data, design: show ? { ...d.design, showPhoto: true } : d.design };
    });
    if (show) say(m.toast.photoOn);
  }, [doc.data, doc.design.showPhoto, t.photo, update, say, m.toast.photoOn]);

  /* ── translation of the content (headings follow data.lang on their own) ── */
  const [translating, setTranslating] = useState(false);
  const translate = useCallback(async (target: CvLang) => {
    setTranslating(true);
    try {
      const r = await api<{ resume: ResumeData }>('/api/ai/translate', { method: 'POST', json: { resume: docRef.current.data, targetLang: target } });
      update((d) => ({ ...d, data: normaliseResume({ ...r.resume, lang: target, meta: d.data.meta, privacyClause: d.data.privacyClause }) }), { coalesce: false });
      withUndo(m.toast.translated);
    } catch {
      say(m.toast.translateFailed);
    } finally { setTranslating(false); }
  }, [update, withUndo, say, m.toast.translated, m.toast.translateFailed]);

  /* ── target country and experience: re-apply that country's conventions ── */
  const setTarget = useCallback((country: string, level: Level) => {
    const c = conventionFor(country);
    const levelChanged = level !== doc.data.meta.level;
    update((d) => ({
      ...d,
      data: { ...d.data, privacyClause: c.privacyClause, meta: { ...d.data.meta, country, level } },
      design: {
        ...d.design,
        showPhoto: c.photo === 'avoid' ? false : d.design.showPhoto || Boolean(d.data.personal.photo),
        // A hand-made order survives a change of country; a new level re-sorts.
        sectionOrder: levelChanged ? sectionOrderFor(level) : d.design.sectionOrder,
      },
    }), { coalesce: false });
    const name = countryName(country, INTL[locale]);
    if (c.lang !== doc.data.lang && country !== doc.data.meta.country) {
      say(m.toast.conventions(name), { label: m.design.translate(m.langTo[c.lang]), run: () => void translate(c.lang) });
    } else {
      withUndo(m.toast.conventions(name));
    }
  }, [doc.data.meta, doc.data.lang, update, locale, say, withUndo, translate, m]);

  /* ── review findings: one undoable step each ── */
  const onApply = useCallback((patch: Patch) => {
    update((d) => ({ ...d, ...patch({ data: d.data, design: d.design }) }), { coalesce: false });
    withUndo(m.toast.applied);
  }, [update, withUndo, m.toast.applied]);

  /* ── profile sync: never automatic, a CV may be tailored on purpose ── */
  const pushToProfile = useCallback(async <T extends Experience | Education>(kind: 'experience' | 'education', item: T) => {
    const r = await api<{ id: string; profile: ProfileData }>('/api/me/profile', { method: 'PATCH', json: { kind, item } });
    setProfile(r.profile);
    // Point the CV item at its profile twin, so later edits compare against it.
    update((d) => ({ ...d, data: { ...d.data, [kind]: (d.data[kind] as T[]).map((x) => (x.id === item.id ? { ...x, originId: r.id } : x)) } }), { coalesce: false });
  }, [update]);

  const expSync = useMemo<Sync<Experience> | undefined>(() => profile ? makeSync({
    originals: profile.experience, current: doc.data.experience, fields: EXPERIENCE_FIELDS,
    blank: (e) => !e.role.trim() && !e.company.trim(),
    label: (e) => [e.role, e.company].filter(Boolean).join(' · '),
    push: (e) => pushToProfile('experience', e),
    add: (e) => { setData((d) => ({ ...d, experience: [...d.experience, { ...e, id: newId(), originId: e.id }] })); say(m.toast.added); },
  }) : undefined, [profile, doc.data.experience, pushToProfile, setData, say, m.toast.added]);

  const eduSync = useMemo<Sync<Education> | undefined>(() => profile ? makeSync({
    originals: profile.education, current: doc.data.education, fields: EDUCATION_FIELDS,
    blank: (e) => !e.degree.trim() && !e.institution.trim(),
    label: (e) => [e.degree, e.institution].filter(Boolean).join(' · '),
    push: (e) => pushToProfile('education', e),
    add: (e) => { setData((d) => ({ ...d, education: [...d.education, { ...e, id: newId(), originId: e.id }] })); say(m.toast.added); },
  }) : undefined, [profile, doc.data.education, pushToProfile, setData, say, m.toast.added]);

  /* ── fit to one page: density first, then shrink the type in small steps ── */
  const [fitting, setFitting] = useState(false);
  const fitStep = useRef(0);
  const FIT: Partial<Design>[] = [{ density: 'compact' }, { fontScale: 0.95 }, { fontScale: 0.9 }, { fontScale: 0.85 }];
  const onFit = () => { fitStep.current = 0; setFitting(true); setDesign(FIT[0]); };
  useEffect(() => {
    if (!fitting) return;
    const timer = setTimeout(() => {
      if (pages <= 1) { setFitting(false); withUndo(m.toast.fitted); return; }
      fitStep.current += 1;
      const next = FIT[fitStep.current];
      if (!next || (next.fontScale && doc.design.fontScale <= next.fontScale)) {
        const n = FIT.slice(fitStep.current).find((s) => !s.fontScale || s.fontScale < doc.design.fontScale);
        if (!n) { setFitting(false); say(m.toast.tooLong); return; }
        fitStep.current = FIT.indexOf(n);
        setDesign(n, true);
        return;
      }
      setDesign(next, true);
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitting, pages, doc.design.fontScale, doc.design.density]);

  const jump = (section: string) => {
    if (section === 'design') { setTab('design'); return; }
    setTab('content');
    setOpen(section as SectionId);
    setTimeout(() => document.getElementById(`sec-${section}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  const checkScore = useMemo(() => score(runChecks(doc.data, doc.design)), [doc.data, doc.design]);
  const europass = t.layout === 'europass';
  const sections: SectionId[] = ['personal', 'summary', 'experience', 'education', 'skills', 'languages', 'certifications', 'custom', 'privacy'];
  const done = sectionsDone(doc.data);
  const ui = useSectionUi();

  return (
    <div className="flex h-svh flex-col overflow-hidden bg-cloud">
      {/* ── top bar ── */}
      <header className="z-30 flex h-16 flex-none items-center gap-2 border-b border-line bg-white px-3 sm:gap-3 sm:px-4">
        <Link href={to('dashboard')} className="grid size-10 flex-none place-items-center rounded-full text-ink-2 hover:bg-cloud" aria-label={m.back}><ArrowLeft size={19} /></Link>
        <input
          value={doc.title}
          onChange={(e) => update((d) => ({ ...d, title: e.target.value }))}
          onBlur={() => { if (!doc.title.trim()) update((d) => ({ ...d, title: m.defaultTitle })); }}
          maxLength={160}
          className="min-w-0 max-w-[18rem] flex-1 truncate rounded-lg px-2 py-1.5 text-[15px] font-bold outline-none hover:bg-cloud focus:bg-cloud"
          aria-label={m.docName}
        />
        <SaveBadge m={m} state={id ? save : 'saved'} playground={!id} />
        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={undo} disabled={!canUndo} className="hidden size-10 place-items-center rounded-full text-ink-2 hover:bg-cloud disabled:opacity-30 sm:grid" aria-label={m.undo}><Undo2 size={18} /></button>
          <button type="button" onClick={redo} disabled={!canRedo} className="hidden size-10 place-items-center rounded-full text-ink-2 hover:bg-cloud disabled:opacity-30 sm:grid" aria-label={m.redo}><Redo2 size={18} /></button>
          <DownloadMenu
            m={m} id={id} flush={flush} unlocked={unlocked} credits={credits} returnTo={id ? to('editor', id) : to('dashboard')}
            onUnlocked={() => { if (!unlocked) setCredits((c) => Math.max(0, c - 1)); setUnlocked(true); }}
            onError={say}
          />
        </div>
      </header>

      <AnimatePresence initial={false}>
        {save === 'conflict' && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="z-20 flex-none overflow-hidden bg-saffron-soft">
            <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
              <AlertTriangle size={17} className="flex-none text-saffron-deep" />
              <p className="flex-1 font-body text-[14px] text-ink-2">{m.conflict.text}</p>
              <button type="button" onClick={() => void reload()} className="rounded-full bg-ink px-3.5 py-1.5 text-[13px] font-bold text-white">{m.conflict.reload}</button>
              <button type="button" onClick={() => void overwrite()} className="rounded-full px-3.5 py-1.5 text-[13px] font-bold text-ink-2 hover:bg-white">{m.conflict.keep}</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(440px,1fr)_minmax(0,1.08fr)]">
        {/* ── left: content / design / check ── */}
        <div className={cn('flex min-h-0 flex-col border-r border-line bg-cloud', mobilePreview && 'hidden lg:flex')}>
          <LayoutGroup>
            <nav className="flex flex-none gap-1 px-4 pt-4 sm:px-6" aria-label={m.panels}>
              {([['content', m.tabs.content], ['ai', ai.tab], ['design', m.tabs.design], ['check', `${m.tabs.check} ${checkScore}`]] as const).map(([k, label]) => (
                <button key={k} type="button" onClick={() => setTab(k)} className={cn('relative rounded-full px-4 py-2 text-[14px] font-bold transition-colors', tab === k ? 'text-white' : 'text-ink-2 hover:text-ink')}>
                  {tab === k && <motion.span layoutId="ed-tab" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 450, damping: 34 }} />}
                  <span className="relative">{label}</span>
                </button>
              ))}
            </nav>
          </LayoutGroup>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-28 pt-5 sm:px-6" data-lenis-prevent>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={tab} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35, ease: EASE }}>
                {tab === 'content' && (
                  <div className="space-y-3">
                    {sections.map((s) => (
                      <SectionCard key={s} id={s} {...ui(s)} done={done[s]} open={open === s} onToggle={() => setOpen(open === s ? null : s)}>
                        {s === 'personal' && (
                          <PersonalForm
                            data={doc.data} set={setPersonal} europass={europass}
                            photo={{ supported: t.photo, shown: doc.design.showPhoto, onShow: () => setDesign({ showPhoto: true }) }}
                          />
                        )}
                        {s === 'summary' && <SummaryForm data={doc.data} set={setData} />}
                        {s === 'experience' && <ExperienceForm data={doc.data} set={setData} sync={expSync} />}
                        {s === 'education' && <EducationForm data={doc.data} set={setData} sync={eduSync} />}
                        {s === 'skills' && <SkillsForm data={doc.data} set={setData} />}
                        {s === 'languages' && <LanguagesForm data={doc.data} set={setData} />}
                        {s === 'certifications' && <CertificationsForm data={doc.data} set={setData} />}
                        {s === 'custom' && <CustomForm data={doc.data} set={setData} />}
                        {s === 'privacy' && <PrivacyForm data={doc.data} set={setData} />}
                      </SectionCard>
                    ))}
                  </div>
                )}
                {tab === 'ai' && <AiPanel docId={id} doc={doc} update={update} translate={translate} say={say} />}
                {tab === 'design' && (
                  <div className="rounded-3xl bg-white p-6 shadow-card">
                    <DesignPanel
                      data={doc.data} design={doc.design} setDesign={setDesign} setLang={setLang}
                      setTarget={setTarget} translate={(l) => void translate(l)} translating={translating}
                      pages={pages} onFit={onFit} fitting={fitting}
                    />
                  </div>
                )}
                {tab === 'check' && <div className="rounded-3xl bg-white p-6 shadow-card"><CheckPanel data={doc.data} design={doc.design} onJump={jump} onApply={onApply} /></div>}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* ── right: live preview ── */}
        <div className={cn('relative min-h-0 overflow-y-auto overscroll-contain', !mobilePreview && 'hidden lg:block')} data-lenis-prevent>
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-gradient-to-b from-[#e9ebf2] via-[#e9ebf2]/90 to-transparent px-6 pb-6 pt-4">
            <p className="text-[13px] font-bold text-ink-2">{t.name} <span className="font-medium text-mute">· {m.pages(pages)}</span></p>
            {pages > 1 && tab !== 'design' && (
              <button type="button" onClick={() => { setTab('design'); onFit(); }} className="rounded-full bg-white px-3 py-1.5 text-[12.5px] font-bold text-ink shadow-card hover:shadow-lift">{m.fitOne}</button>
            )}
          </div>
          <div className="min-h-full bg-[#e9ebf2] px-4 pb-24 sm:px-10">
            <motion.div layout className="mx-auto max-w-[680px] [&_.cv-page]:shadow-paper [&_.cv-page+.cv-page]:mt-6">
              <ScaledDocument data={doc.data} design={doc.design} onPaginate={setPages} watermark={!unlocked && credits === 0} />
            </motion.div>
          </div>
        </div>
      </div>

      {/* mobile preview toggle */}
      <button
        type="button" onClick={() => setMobilePreview((v) => !v)}
        className="fixed bottom-5 left-1/2 z-40 inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-5 py-3.5 text-[14px] font-bold text-white shadow-lift lg:hidden"
      >
        {mobilePreview ? <><PenLine size={16} /> {m.edit}</> : <><Eye size={16} /> {m.preview}</>}
      </button>

      <AnimatePresence>
        {toast && (
          <motion.div key={toast.text} role="status" initial={{ opacity: 0, y: 30, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: 20, x: '-50%' }} className="fixed bottom-20 left-1/2 z-50 flex max-w-[92vw] items-center gap-3 rounded-2xl bg-ink px-5 py-3.5 text-[14px] font-medium text-white shadow-lift lg:bottom-8">
            <span>{toast.text}</span>
            {toast.action && (
              <button type="button" onClick={() => { toast.action!.run(); setToast(null); }} className="flex-none rounded-full bg-white/15 px-3 py-1 text-[13px] font-bold hover:bg-white/25">{toast.action.label}</button>
            )}
            <button type="button" onClick={() => setToast(null)} className="flex-none text-white/60 hover:text-white" aria-label={m.close}><X size={16} /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Wires one CV list (experience or education) to its profile counterpart. */
function makeSync<T extends { id: string; originId: string }>(o: {
  originals: T[]; current: T[]; fields: (keyof T)[];
  blank: (item: T) => boolean; label: (item: T) => string;
  push: (item: T) => Promise<void>; add: (item: T) => void;
}): Sync<T> {
  const ids = new Set(o.originals.map((x) => x.id));
  const linked = new Set(o.current.map((x) => x.originId).filter(Boolean));
  return {
    status: (item) => {
      if (o.blank(item)) return 'same';
      if (!item.originId || !ids.has(item.originId)) return 'new';
      return differsFromOrigin(item, o.originals, o.fields) ? 'differs' : 'same';
    },
    push: o.push,
    missing: o.originals.filter((x) => !linked.has(x.id) && !o.blank(x)),
    add: o.add,
    label: o.label,
  };
}

function SaveBadge({ m, state, playground }: { m: EditorMessages; state: SaveState; playground: boolean }) {
  if (playground) return <span className="hidden rounded-full bg-saffron-soft px-2.5 py-1 text-[12px] font-bold text-saffron-deep sm:inline">{m.save.playground}</span>;
  const map: Record<SaveState, [React.ReactNode, string, string]> = {
    saved: [<Check key="i" size={13} strokeWidth={3} />, m.save.saved, 'text-teal-deep'],
    dirty: [<span key="i" className="size-1.5 rounded-full bg-mute" />, m.save.dirty, 'text-mute'],
    saving: [<Loader2 key="i" size={13} className="animate-spin" />, m.save.saving, 'text-mute'],
    error: [<CloudOff key="i" size={13} />, m.save.error, 'text-coral-deep'],
    offline: [<CloudOff key="i" size={13} />, m.save.offline, 'text-coral-deep'],
    conflict: [<AlertTriangle key="i" size={13} />, m.save.conflict, 'text-saffron-deep'],
  };
  const [icon, label, cls] = map[state];
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span key={state} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className={cn('hidden items-center gap-1.5 text-[12.5px] font-bold sm:inline-flex', cls)}>
        {icon}{label}
      </motion.span>
    </AnimatePresence>
  );
}

/* ── download + paywall ──────────────────────────────────────────── */

function DownloadMenu({ m, id, flush, unlocked, credits, returnTo, onUnlocked, onError }: {
  m: EditorMessages; id: string | null; flush: () => Promise<boolean>; unlocked: boolean; credits: number; returnTo: string;
  onUnlocked: () => void; onError: (msg: string) => void;
}) {
  const d = m.download;
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState<'pdf' | 'docx' | null>(null);
  const [wall, setWall] = useState(false);

  async function get(kind: 'pdf' | 'docx') {
    setMenu(false);
    if (!id) { onError(d.previewOnly); return; }
    setBusy(kind);
    try {
      if (!(await flush())) throw new Error(d.saveFailed);
      const res = await fetch(kind === 'pdf' ? '/api/pdf' : `/api/resumes/${id}/docx`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(kind === 'pdf' ? { resumeId: id } : {}),
      });
      if (res.status === 402) { setWall(true); return; }
      if (!res.ok) throw new Error(res.status === 401 ? d.expired : d.failed);
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? `CV.${kind}`;
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      onUnlocked();
    } catch (e) {
      onError(e instanceof Error && e.message ? e.message : d.failed);
    } finally { setBusy(null); }
  }

  return (
    <div className="relative">
      <div className="flex">
        <button type="button" onClick={() => get('pdf')} disabled={busy !== null} className="inline-flex h-10 items-center gap-2 rounded-l-full bg-cobalt pl-4 pr-3 text-[14px] font-bold text-white transition-colors hover:bg-cobalt-deep disabled:opacity-70">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
          <span className="hidden sm:inline">{busy === 'docx' ? d.preparingWord : busy ? d.preparingPdf : d.pdf}</span>
        </button>
        <button type="button" onClick={() => setMenu((x) => !x)} className="grid h-10 w-9 place-items-center rounded-r-full border-l border-white/25 bg-cobalt text-white hover:bg-cobalt-deep" aria-label={d.formats} aria-expanded={menu}>
          <ChevronDown size={16} />
        </button>
      </div>
      <AnimatePresence>
        {menu && (
          <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} className="absolute right-0 top-12 z-40 w-60 origin-top-right rounded-2xl bg-white p-1.5 shadow-lift ring-1 ring-black/5">
            <MenuItem icon={<Download size={16} />} title={d.pdfTitle} sub={d.pdfSub} onClick={() => get('pdf')} />
            <MenuItem icon={<FileText size={16} />} title={d.wordTitle} sub={d.wordSub} onClick={() => get('docx')} />
            {!unlocked && <p className="px-3 pb-2 pt-1.5 text-[12px] text-mute">{credits > 0 ? d.credits(credits) : d.unlockForever}</p>}
          </motion.div>
        )}
      </AnimatePresence>
      <Paywall m={m} open={wall} onClose={() => setWall(false)} resumeId={id} returnTo={returnTo} />
    </div>
  );
}

function MenuItem({ icon, title, sub, onClick }: { icon: React.ReactNode; title: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-cloud">
      <span className="grid size-9 place-items-center rounded-xl bg-cobalt-soft text-cobalt-deep">{icon}</span>
      <span><span className="block text-[14px] font-bold">{title}</span><span className="block text-[12px] text-mute">{sub}</span></span>
    </button>
  );
}

function Paywall({ m, open, onClose, resumeId, returnTo }: { m: EditorMessages; open: boolean; onClose: () => void; resumeId: string | null; returnTo: string }) {
  const p = m.paywall;
  const locale = useLocale();
  const [busy, setBusy] = useState<'single' | 'triple' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function buy(pack: 'single' | 'triple') {
    setBusy(pack); setErr(null);
    try {
      const j = await api<{ url: string }>('/api/billing/checkout', { method: 'POST', json: { pack, resumeId, returnTo, locale } });
      if (!j.url) throw new Error();
      window.location.assign(j.url);
    } catch { setErr(p.failed); setBusy(null); }
  }
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div role="dialog" aria-modal aria-labelledby="pw-title" initial={{ opacity: 0, y: 40, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20 }} transition={{ duration: 0.5, ease: EASE }} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-3xl bg-white p-7 shadow-lift sm:p-9">
            <div className="flex items-start justify-between gap-4">
              <h2 id="pw-title" className="text-3xl font-bold leading-tight tracking-[-0.03em]">{p.title}</h2>
              <button type="button" onClick={onClose} className="grid size-9 flex-none place-items-center rounded-full text-mute hover:bg-cloud" aria-label={m.close}><X size={18} /></button>
            </div>
            <p className="mt-3 font-body text-[15px] leading-relaxed text-mute">{p.text}</p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <PackButton title={p.single[0]} price={p.single[1]} sub={p.single[2]} busy={busy === 'single'} onClick={() => buy('single')} highlight />
              <PackButton title={p.triple[0]} price={p.triple[1]} sub={p.triple[2]} busy={busy === 'triple'} onClick={() => buy('triple')} />
            </div>
            {err && <p className="mt-4 text-[14px] font-medium text-coral-deep">{err}</p>}
            <p className="mt-6 text-center text-[12.5px] text-mute">{p.secure}</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function PackButton({ title, price, sub, onClick, busy, highlight }: { title: string; price: string; sub: string; onClick: () => void; busy: boolean; highlight?: boolean }) {
  return (
    <motion.button type="button" onClick={onClick} disabled={busy} whileHover={{ y: -3 }} className={cn('rounded-2xl p-5 text-left transition-shadow', highlight ? 'bg-cobalt text-white shadow-[0_20px_40px_-16px_rgb(47_69_255/0.6)]' : 'bg-cloud hover:shadow-card')}>
      <span className={cn('block text-[14px] font-bold', highlight ? 'text-white/80' : 'text-ink-2')}>{title}</span>
      <span className="mt-2 block text-4xl font-black tracking-[-0.04em]">{price}</span>
      <span className={cn('mt-1 flex items-center gap-1.5 text-[13px]', highlight ? 'text-white/70' : 'text-mute')}>{busy && <Loader2 size={13} className="animate-spin" />}{sub}</span>
    </motion.button>
  );
}
