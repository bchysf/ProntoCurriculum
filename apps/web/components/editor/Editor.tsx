'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  ArrowLeft, Check, ChevronDown, CloudOff, Download, Eye, FileText, Loader2, PenLine, Redo2, Undo2, X,
} from 'lucide-react';
import { ScaledDocument } from '@/components/cv/ScaledDocument';
import { getTemplate } from '@/templates/registry';
import type { CvLang, Design, ResumeData } from '@/lib/resume/schema';
import { useEditor, type Doc, type SaveState } from './useEditor';
import {
  SECTION_UI, SectionCard, PersonalForm, SummaryForm, ExperienceForm, EducationForm, SkillsForm, LanguagesForm, CertificationsForm, CustomForm, PrivacyForm,
} from './forms';
import { DesignPanel } from './DesignPanel';
import { CheckPanel, runChecks, score } from './CheckPanel';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;
type Tab = 'content' | 'design' | 'check';
type SectionId = keyof typeof SECTION_UI;

export type EditorProps = {
  id: string | null; // null = playground, nothing is saved
  initial: Doc;
  unlocked: boolean;
  credits: number;
  paid?: boolean;
};

export function Editor({ id, initial, unlocked: initUnlocked, credits: initCredits, paid }: EditorProps) {
  const { doc, update, undo, redo, save, flush, canUndo, canRedo } = useEditor(id, initial);
  const [tab, setTab] = useState<Tab>('content');
  const [open, setOpen] = useState<SectionId | null>(initial.data.experience.length ? 'experience' : 'personal');
  const [pages, setPages] = useState(1);
  const [mobilePreview, setMobilePreview] = useState(false);
  const [unlocked, setUnlocked] = useState(initUnlocked);
  const [credits, setCredits] = useState(initCredits);
  const [toast, setToast] = useState<string | null>(
    !paid ? null : initUnlocked || initCredits > 0 ? 'Pagamento ricevuto: ora puoi scaricare il CV.' : 'Pagamento ricevuto. Il credito arriva in pochi secondi: poi puoi scaricare.',
  );
  // Drop ?pagamento=…&sessione=… so a reload does not repeat the message.
  useEffect(() => { if (paid) window.history.replaceState(null, '', window.location.pathname); }, [paid]);

  const setData = useCallback((fn: (d: ResumeData) => ResumeData) => update((d) => ({ ...d, data: fn(d.data) })), [update]);
  const setDesign = useCallback((patch: Partial<Design>, coalesce = false) => update((d) => ({ ...d, design: { ...d.design, ...patch } }), { coalesce }), [update]);
  const setLang = useCallback((lang: CvLang) => update((d) => ({ ...d, data: { ...d.data, lang } }), { coalesce: false }), [update]);

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 5000); return () => clearTimeout(t); }, [toast]);

  /* ── fit to one page: density first, then shrink the type in small steps ── */
  const [fitting, setFitting] = useState(false);
  const fitStep = useRef(0);
  const FIT: Partial<Design>[] = [{ density: 'compact' }, { fontScale: 0.95 }, { fontScale: 0.9 }, { fontScale: 0.85 }];
  const onFit = () => { fitStep.current = 0; setFitting(true); setDesign(FIT[0]); };
  useEffect(() => {
    if (!fitting) return;
    const t = setTimeout(() => {
      if (pages <= 1) { setFitting(false); setToast('Fatto: il CV sta in una pagina.'); return; }
      fitStep.current += 1;
      const next = FIT[fitStep.current];
      if (!next || (next.fontScale && doc.design.fontScale <= next.fontScale)) {
        const n = FIT.slice(fitStep.current).find((s) => !s.fontScale || s.fontScale < doc.design.fontScale);
        if (!n) { setFitting(false); setToast('Il contenuto è troppo lungo per una pagina: prova ad accorciare le esperienze più vecchie.'); return; }
        fitStep.current = FIT.indexOf(n);
        setDesign(n, true);
        return;
      }
      setDesign(next, true);
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitting, pages, doc.design.fontScale, doc.design.density]);

  const jump = (section: string) => {
    if (section === 'design') { setTab('design'); return; }
    setTab('content');
    setOpen(section as SectionId);
    setTimeout(() => document.getElementById(`sec-${section}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  const t = getTemplate(doc.design.template);
  const checkScore = useMemo(() => score(runChecks(doc.data, doc.design)), [doc.data, doc.design]);
  const europass = t.layout === 'europass';
  const sections: SectionId[] = ['personal', 'summary', 'experience', 'education', 'skills', 'languages', 'certifications', 'custom', 'privacy'];
  const done: Partial<Record<SectionId, boolean>> = {
    personal: Boolean(doc.data.personal.firstName && doc.data.personal.email),
    summary: doc.data.summary.trim().length > 80,
    experience: doc.data.experience.length > 0,
    education: doc.data.education.length > 0,
    skills: doc.data.skills.length >= 5,
    languages: doc.data.languages.length > 0,
    certifications: doc.data.certifications.length > 0,
    custom: doc.data.custom.length > 0,
  };

  return (
    <div className="flex h-svh flex-col overflow-hidden bg-cloud">
      {/* ── top bar ── */}
      <header className="z-30 flex h-16 flex-none items-center gap-2 border-b border-line bg-white px-3 sm:gap-3 sm:px-4">
        <Link href="/area-personale" className="grid size-10 flex-none place-items-center rounded-full text-ink-2 hover:bg-cloud" aria-label="Torna all’area personale"><ArrowLeft size={19} /></Link>
        <input
          value={doc.title}
          onChange={(e) => update((d) => ({ ...d, title: e.target.value }))}
          onBlur={() => { if (!doc.title.trim()) update((d) => ({ ...d, title: 'Il mio CV' })); }}
          className="min-w-0 max-w-[18rem] flex-1 truncate rounded-lg px-2 py-1.5 text-[15px] font-bold outline-none hover:bg-cloud focus:bg-cloud"
          aria-label="Nome del documento"
        />
        <SaveBadge state={id ? save : 'saved'} playground={!id} />
        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={undo} disabled={!canUndo} className="hidden size-10 place-items-center rounded-full text-ink-2 hover:bg-cloud disabled:opacity-30 sm:grid" aria-label="Annulla"><Undo2 size={18} /></button>
          <button type="button" onClick={redo} disabled={!canRedo} className="hidden size-10 place-items-center rounded-full text-ink-2 hover:bg-cloud disabled:opacity-30 sm:grid" aria-label="Ripeti"><Redo2 size={18} /></button>
          <DownloadMenu
            id={id} flush={flush} unlocked={unlocked} credits={credits}
            onUnlocked={() => { if (!unlocked) setCredits((c) => Math.max(0, c - 1)); setUnlocked(true); }}
            onError={setToast}
          />
        </div>
      </header>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(440px,1fr)_minmax(0,1.08fr)]">
        {/* ── left: content / design / check ── */}
        <div className={cn('flex min-h-0 flex-col border-r border-line bg-cloud', mobilePreview && 'hidden lg:flex')}>
          <LayoutGroup>
            <nav className="flex flex-none gap-1 px-4 pt-4 sm:px-6" aria-label="Pannelli">
              {([['content', 'Contenuto'], ['design', 'Design'], ['check', `Controllo ${checkScore}`]] as const).map(([k, label]) => (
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
                      <SectionCard key={s} id={s} {...SECTION_UI[s]} done={done[s]} open={open === s} onToggle={() => setOpen(open === s ? null : s)}>
                        {s === 'personal' && <PersonalForm data={doc.data} set={setData} europass={europass} />}
                        {s === 'summary' && <SummaryForm data={doc.data} set={setData} />}
                        {s === 'experience' && <ExperienceForm data={doc.data} set={setData} />}
                        {s === 'education' && <EducationForm data={doc.data} set={setData} />}
                        {s === 'skills' && <SkillsForm data={doc.data} set={setData} />}
                        {s === 'languages' && <LanguagesForm data={doc.data} set={setData} />}
                        {s === 'certifications' && <CertificationsForm data={doc.data} set={setData} />}
                        {s === 'custom' && <CustomForm data={doc.data} set={setData} />}
                        {s === 'privacy' && <PrivacyForm data={doc.data} set={setData} />}
                      </SectionCard>
                    ))}
                  </div>
                )}
                {tab === 'design' && <div className="rounded-3xl bg-white p-6 shadow-card"><DesignPanel data={doc.data} design={doc.design} setDesign={setDesign} setLang={setLang} pages={pages} onFit={onFit} fitting={fitting} /></div>}
                {tab === 'check' && <div className="rounded-3xl bg-white p-6 shadow-card"><CheckPanel data={doc.data} design={doc.design} onJump={jump} /></div>}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* ── right: live preview ── */}
        <div className={cn('relative min-h-0 overflow-y-auto overscroll-contain', !mobilePreview && 'hidden lg:block')} data-lenis-prevent>
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-gradient-to-b from-[#e9ebf2] via-[#e9ebf2]/90 to-transparent px-6 pb-6 pt-4">
            <p className="text-[13px] font-bold text-ink-2">{t.name} <span className="font-medium text-mute">· {pages} {pages === 1 ? 'pagina' : 'pagine'}</span></p>
            {pages > 1 && tab !== 'design' && (
              <button type="button" onClick={() => { setTab('design'); onFit(); }} className="rounded-full bg-white px-3 py-1.5 text-[12.5px] font-bold text-ink shadow-card hover:shadow-lift">Adatta a una pagina</button>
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
        {mobilePreview ? <><PenLine size={16} /> Modifica</> : <><Eye size={16} /> Anteprima</>}
      </button>

      <AnimatePresence>
        {toast && (
          <motion.div role="status" initial={{ opacity: 0, y: 30, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: 20, x: '-50%' }} className="fixed bottom-20 left-1/2 z-50 flex max-w-[92vw] items-center gap-3 rounded-2xl bg-ink px-5 py-3.5 text-[14px] font-medium text-white shadow-lift lg:bottom-8">
            {toast}
            <button type="button" onClick={() => setToast(null)} className="text-white/60 hover:text-white" aria-label="Chiudi"><X size={16} /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SaveBadge({ state, playground }: { state: SaveState; playground: boolean }) {
  if (playground) return <span className="hidden rounded-full bg-saffron-soft px-2.5 py-1 text-[12px] font-bold text-saffron-deep sm:inline">Anteprima, non salvato</span>;
  const map: Record<SaveState, [React.ReactNode, string, string]> = {
    saved: [<Check key="i" size={13} strokeWidth={3} />, 'Salvato', 'text-teal-deep'],
    dirty: [<span key="i" className="size-1.5 rounded-full bg-mute" />, 'Modifiche', 'text-mute'],
    saving: [<Loader2 key="i" size={13} className="animate-spin" />, 'Salvataggio', 'text-mute'],
    error: [<CloudOff key="i" size={13} />, 'Non salvato, riprovo', 'text-coral-deep'],
    offline: [<CloudOff key="i" size={13} />, 'Sei offline', 'text-coral-deep'],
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

function DownloadMenu({ id, flush, unlocked, credits, onUnlocked, onError }: {
  id: string | null; flush: () => Promise<boolean>; unlocked: boolean; credits: number; onUnlocked: () => void; onError: (m: string) => void;
}) {
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState<'pdf' | 'docx' | null>(null);
  const [wall, setWall] = useState(false);

  async function get(kind: 'pdf' | 'docx') {
    setMenu(false);
    if (!id) { onError('Questa è un’anteprima: accedi per scaricare.'); return; }
    setBusy(kind);
    try {
      if (!(await flush())) throw new Error('Salvataggio non riuscito. Controlla la connessione.');
      const res = await fetch(kind === 'pdf' ? '/api/pdf' : `/api/resumes/${id}/docx`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(kind === 'pdf' ? { resumeId: id } : {}),
      });
      if (res.status === 402) { setWall(true); return; }
      if (!res.ok) throw new Error(res.status === 401 ? 'Sessione scaduta. Accedi di nuovo.' : 'Download non riuscito. Riprova tra poco.');
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? `CV.${kind}`;
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      onUnlocked();
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Download non riuscito.');
    } finally { setBusy(null); }
  }

  return (
    <div className="relative">
      <div className="flex">
        <button type="button" onClick={() => get('pdf')} disabled={busy !== null} className="inline-flex h-10 items-center gap-2 rounded-l-full bg-cobalt pl-4 pr-3 text-[14px] font-bold text-white transition-colors hover:bg-cobalt-deep disabled:opacity-70">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
          <span className="hidden sm:inline">{busy === 'docx' ? 'Preparo il Word' : busy ? 'Preparo il PDF' : 'Scarica PDF'}</span>
        </button>
        <button type="button" onClick={() => setMenu((m) => !m)} className="grid h-10 w-9 place-items-center rounded-r-full border-l border-white/25 bg-cobalt text-white hover:bg-cobalt-deep" aria-label="Altri formati" aria-expanded={menu}>
          <ChevronDown size={16} />
        </button>
      </div>
      <AnimatePresence>
        {menu && (
          <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} className="absolute right-0 top-12 z-40 w-60 origin-top-right rounded-2xl bg-white p-1.5 shadow-lift ring-1 ring-black/5">
            <MenuItem icon={<Download size={16} />} title="PDF" sub="Identico all’anteprima" onClick={() => get('pdf')} />
            <MenuItem icon={<FileText size={16} />} title="Word (.docx)" sub="Da modificare in Word" onClick={() => get('docx')} />
            {!unlocked && <p className="px-3 pb-2 pt-1.5 text-[12px] text-mute">{credits > 0 ? `Hai ${credits} ${credits === 1 ? 'download incluso' : 'CV da sbloccare'}.` : 'Il download sblocca questo CV per sempre.'}</p>}
          </motion.div>
        )}
      </AnimatePresence>
      <Paywall open={wall} onClose={() => setWall(false)} resumeId={id} />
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

function Paywall({ open, onClose, resumeId }: { open: boolean; onClose: () => void; resumeId: string | null }) {
  const [busy, setBusy] = useState<'single' | 'triple' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function buy(pack: 'single' | 'triple') {
    setBusy(pack); setErr(null);
    try {
      const res = await fetch('/api/billing/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pack, resumeId, returnTo: `/editor/${resumeId}` }) });
      const j = await res.json();
      if (!res.ok || !j.url) throw new Error();
      window.location.assign(j.url);
    } catch { setErr('Non riusciamo ad aprire il pagamento. Riprova.'); setBusy(null); }
  }
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div role="dialog" aria-modal aria-labelledby="pw-title" initial={{ opacity: 0, y: 40, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20 }} transition={{ duration: 0.5, ease: EASE }} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-3xl bg-white p-7 shadow-lift sm:p-9">
            <div className="flex items-start justify-between gap-4">
              <h2 id="pw-title" className="text-3xl font-bold leading-tight tracking-[-0.03em]">Sblocca il tuo CV</h2>
              <button type="button" onClick={onClose} className="grid size-9 flex-none place-items-center rounded-full text-mute hover:bg-cloud" aria-label="Chiudi"><X size={18} /></button>
            </div>
            <p className="mt-3 font-body text-[15px] leading-relaxed text-mute">Hai già usato il download incluso. Un CV sbloccato si riscarica e si modifica quando vuoi, in PDF e Word.</p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <PackButton title="Questo CV" price="1,99" sub="pagamento unico" busy={busy === 'single'} onClick={() => buy('single')} highlight />
              <PackButton title="Tre CV" price="4,99" sub="per adattarli agli annunci" busy={busy === 'triple'} onClick={() => buy('triple')} />
            </div>
            {err && <p className="mt-4 text-[14px] font-medium text-coral-deep">{err}</p>}
            <p className="mt-6 text-center text-[12.5px] text-mute">Pagamento sicuro con Stripe. Nessun abbonamento.</p>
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
      <span className="mt-2 block text-4xl font-black tracking-[-0.04em]">{price} &euro;</span>
      <span className={cn('mt-1 flex items-center gap-1.5 text-[13px]', highlight ? 'text-white/70' : 'text-mute')}>{busy && <Loader2 size={13} className="animate-spin" />}{sub}</span>
    </motion.button>
  );
}
