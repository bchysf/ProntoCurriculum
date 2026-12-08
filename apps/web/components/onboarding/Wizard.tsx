'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createPortal } from 'react-dom';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, FilePlus2, FileUp, Linkedin, Loader2, UserRound, X } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { TemplateThumb } from '@/components/cv/TemplateThumb';
import { TEMPLATES, getTemplate } from '@/templates/registry';
import { ACCENT_HEX, ACCENT_NAMES } from '@/templates/tokens';
import { sampleFor } from '@/templates/sample';
import {
  ACCENTS, LEVELS, defaultDesign, emptyResume, type Accent, type Design, type Level, type ProfileData, type ResumeData,
} from '@/lib/resume/schema';
import { flattenSkills } from '@/lib/resume/normalise';
import { applyConventions, COUNTRY_CODES, conventionFor, countryName } from '@/lib/resume/conventions';
import { cvFromProfile, profileHasContent } from '@/lib/profile/assemble';
import { extractFile, ImportError } from '@/lib/import/extract';
import { api, ApiError } from '@/lib/client/api';
import { CV_DEFAULTS, INTL, href } from '@/lib/i18n';
import { useHref, useLocale, useT } from '@/lib/i18n/client';
import { wizardMessages, type WizardMessages } from './messages';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;
const DRAFT_KEY = 'pc_draft_v2';
type Source = 'profile' | 'file' | 'linkedin' | 'blank';
type Step = 'start' | 'select' | 'goal' | 'template';
type Draft = {
  data: ResumeData;
  template: string;
  accent: Accent;
  source: Source | null;
  level: Level;
  country: string;
  selection: { experience: string[]; education: string[] };
  addToProfile: boolean;
};

/* localStorage can throw (private mode, quota, disabled storage): the draft
   is a convenience, never a reason for the wizard to fail. */
const store = {
  get(): Draft | null {
    try { const raw = localStorage.getItem(DRAFT_KEY); return raw ? (JSON.parse(raw) as Draft) : null; } catch { return null; }
  },
  set(d: Draft) { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); return true; } catch { return false; } },
  clear() { try { localStorage.removeItem(DRAFT_KEY); } catch { /* nothing to clear */ } },
};

export type WizardProps = {
  signedIn: boolean;
  email: string;
  profile: ProfileData | null;
  targetCountry: string | null;
  initialTemplate?: string;
  initialAccent?: string;
  resume: boolean;
};

export function Wizard({ signedIn, email, profile, targetCountry, initialTemplate, initialAccent, resume }: WizardProps) {
  const m = useT(wizardMessages);
  const locale = useLocale();
  const to = useHref();
  const router = useRouter();
  const site = CV_DEFAULTS[locale];
  const hasProfile = Boolean(profile && profileHasContent(profile));
  const startT = initialTemplate ? getTemplate(initialTemplate) : TEMPLATES[0];

  const [step, setStep] = useState<Step>('start');
  const [dir, setDir] = useState(1);
  const [draft, setDraft] = useState<Draft>(() => ({
    data: emptyResume(site.lang),
    template: startT.id,
    accent: (ACCENTS as readonly string[]).includes(initialAccent ?? '') ? (initialAccent as Accent) : startT.defaults.accent,
    source: null,
    level: 'mid',
    country: targetCountry || site.country,
    selection: { experience: profile?.experience.map((e) => e.id) ?? [], education: profile?.education.map((e) => e.id) ?? [] },
    addToProfile: true,
  }));
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [lostDraft, setLostDraft] = useState(false);

  const order: Step[] = draft.source === 'profile' ? ['start', 'select', 'goal', 'template'] : ['start', 'goal', 'template'];
  const go = (s: Step) => { setDir(order.indexOf(s) >= order.indexOf(step) ? 1 : -1); setStep(s); setErr(null); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  /** The CV and its design, from the draft: selection, conventions, account details. */
  const build = useCallback((d: Draft): { data: ResumeData; design: Design } => {
    const goal = d.data.personal;
    let data: ResumeData;
    if (d.source === 'profile' && profile) {
      data = cvFromProfile(profile, { lang: site.lang, selection: d.selection, email });
      data.personal = { ...data.personal, title: goal.title || data.personal.title, firstName: data.personal.firstName || goal.firstName, lastName: data.personal.lastName || goal.lastName };
    } else {
      data = { ...d.data, personal: { ...d.data.personal, email: d.data.personal.email || email } };
    }
    const t = getTemplate(d.template);
    const base: Design = { ...defaultDesign(), template: t.id, accent: d.accent, font: t.defaults.font };
    return applyConventions(data, base, { country: d.country, level: d.level });
  }, [profile, site.lang, email]);

  const create = useCallback(async (d: Draft) => {
    setCreating(true); setErr(null);
    try {
      const { data, design } = build(d);
      const role = data.personal.title.trim();
      const { id } = await api<{ id: string }>('/api/resumes', { method: 'POST', json: { title: role ? m.cvTitle(role) : undefined, data, design } });
      // An import adds what is new to an existing profile (an empty one is seeded by the server).
      if (hasProfile && d.addToProfile && (d.source === 'file' || d.source === 'linkedin')) {
        await api('/api/me/profile', { method: 'POST', json: { cv: data } }).catch(() => {});
      }
      store.clear();
      router.push(to('editor', id));
    } catch (e) {
      setCreating(false);
      if (e instanceof ApiError && e.status === 401) { saveAndSignup(d); return; }
      setErr(e instanceof Error ? e.message : m.template.failed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build, hasProfile, router, to]);

  // Back from sign-up: create the saved draft straight away, or say it is gone.
  const resumed = useRef(false);
  useEffect(() => {
    if (!resume || resumed.current) return;
    resumed.current = true;
    const d = store.get();
    if (!d) { setLostDraft(true); return; }
    setDraft({ ...d, source: d.source === 'profile' ? null : d.source });
    setStep('template');
    if (signedIn) void create(d);
  }, [resume, signedIn, create]);

  function saveAndSignup(d: Draft) {
    store.set(d);
    const back = `${href('create', locale)}?${locale === 'en' ? 'resume' : 'riprendi'}=1`;
    router.push(`${href('signup', locale)}?next=${encodeURIComponent(back)}`);
  }

  const finish = () => (signedIn ? create(draft) : saveAndSignup(draft));
  const progress = (order.indexOf(step) + 1) / order.length;

  return (
    <div className="min-h-svh bg-cloud">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-cloud/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5">
          <Link href={to('home')} aria-label={m.home}><Logo /></Link>
          <Link href={signedIn ? to('dashboard') : to('home')} className="grid size-10 place-items-center rounded-full text-mute hover:bg-white hover:text-ink" aria-label={m.close}><X size={20} /></Link>
        </div>
        <motion.div aria-hidden className="h-[3px] origin-left bg-cobalt" animate={{ scaleX: progress }} transition={{ duration: 0.8, ease: EASE }} />
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-32 pt-12 md:pt-20">
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.section
            key={step}
            custom={dir}
            variants={{
              in: (d: number) => ({ opacity: 0, x: d * 60, filter: 'blur(6px)' }),
              on: { opacity: 1, x: 0, filter: 'blur(0px)' },
              out: (d: number) => ({ opacity: 0, x: d * -60, filter: 'blur(6px)' }),
            }}
            initial="in" animate="on" exit="out"
            transition={{ duration: 0.55, ease: EASE }}
          >
            {step === 'start' && (
              <StartStep
                m={m} profile={hasProfile ? profile : null} lostDraft={lostDraft} siteLang={site.lang}
                addToProfile={draft.addToProfile} setAddToProfile={(v) => setDraft((d) => ({ ...d, addToProfile: v }))}
                onPick={(source, data) => {
                  setDraft((d) => ({
                    ...d, source,
                    data: data ?? d.data,
                    // A profile CV keeps the profile's name; the goal step only asks for the role.
                    ...(source === 'profile' && profile ? { data: { ...d.data, personal: { ...d.data.personal, firstName: profile.personal.firstName, lastName: profile.personal.lastName, title: profile.personal.title } } } : {}),
                  }));
                  setDir(1); setErr(null); setLostDraft(false);
                  setStep(source === 'profile' ? 'select' : 'goal');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}
            {step === 'select' && profile && (
              <SelectStep m={m} profile={profile} draft={draft} setDraft={setDraft} onBack={() => go('start')} onNext={() => go('goal')} />
            )}
            {step === 'goal' && (
              <GoalStep
                m={m} draft={draft} setDraft={setDraft}
                askName={!(draft.source === 'profile' && profile?.personal.firstName)}
                onBack={() => go(draft.source === 'profile' ? 'select' : 'start')} onNext={() => go('template')}
              />
            )}
            {step === 'template' && (
              <TemplateStep
                m={m} draft={draft} setDraft={setDraft} preview={build(draft).data} onBack={() => go('goal')} onFinish={finish}
                creating={creating} err={err} signedIn={signedIn}
              />
            )}
          </motion.section>
        </AnimatePresence>
      </main>
    </div>
  );
}

/* ── where to start ─────────────────────────────────────────────────── */

type Phase = { kind: 'idle' } | { kind: 'busy'; label: string; pct: number } | { kind: 'done'; data: ResumeData; found: string[] } | { kind: 'error'; msg: string };

function StartStep({ m, profile, lostDraft, siteLang, addToProfile, setAddToProfile, onPick }: {
  m: WizardMessages; profile: ProfileData | null; lostDraft: boolean; siteLang: ResumeData['lang'];
  addToProfile: boolean; setAddToProfile: (v: boolean) => void; onPick: (s: Source, data?: ResumeData) => void;
}) {
  const t = m.start;
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [source, setSource] = useState<Source>('file');
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function handle(file: File, src: Source) {
    setSource(src);
    setPhase({ kind: 'busy', label: t.reading, pct: 0.2 });
    try {
      const { text, photo } = await extractFile(file);
      setPhase({ kind: 'busy', label: t.parsing, pct: 0.55 });
      const { resume } = await api<{ resume: ResumeData }>('/api/ai/parse', { method: 'POST', json: { text, source: src === 'linkedin' ? 'linkedin' : 'cv' } });
      if (photo) resume.personal.photo = photo;
      setPhase({ kind: 'busy', label: t.almost, pct: 0.95 });
      await new Promise((r) => setTimeout(r, 350));
      const skills = flattenSkills(resume.skillGroups).length || resume.skills.length;
      const found = [
        resume.personal.firstName && `${resume.personal.firstName} ${resume.personal.lastName}`.trim(),
        resume.experience.length && t.foundItems.experience(resume.experience.length),
        resume.education.length && t.foundItems.education(resume.education.length),
        skills && t.foundItems.skills(skills),
        resume.languages.length && t.foundItems.languages(resume.languages.length),
        photo && t.foundItems.photo,
      ].filter(Boolean) as string[];
      setPhase({ kind: 'done', data: resume, found });
    } catch (e) {
      setPhase({ kind: 'error', msg: e instanceof ImportError || e instanceof ApiError ? e.message : t.failed });
    }
  }

  const pick = (src: Source) => { setSource(src); input.current?.click(); };
  const dropProps = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setDrag(true); },
    onDragLeave: () => setDrag(false),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) void handle(f, 'file'); },
  };

  return (
    <div>
      <h1 className="max-w-3xl text-[clamp(2.4rem,5.4vw,4.4rem)] font-bold leading-[0.98] tracking-[-0.045em]">{t.title}</h1>
      <p className="mt-5 max-w-xl font-body text-lg leading-relaxed text-mute">{profile ? t.introProfile : t.intro}</p>

      {lostDraft && (
        <motion.p role="status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-8 max-w-2xl rounded-2xl bg-saffron-soft px-5 py-4 font-body text-[15px] text-ink-2">{t.lostDraft}</motion.p>
      )}

      <input
        ref={input} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void handle(f, source); e.target.value = ''; }}
      />

      <AnimatePresence mode="wait">
        {phase.kind === 'idle' || phase.kind === 'error' ? (
          <motion.div key="choices" exit={{ opacity: 0, y: -12 }} className="mt-12 grid gap-5 md:grid-cols-[1.4fr_1fr]">
            {profile ? (
              <motion.button
                type="button" onClick={() => onPick('profile')}
                whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                className="group relative flex min-h-[320px] flex-col justify-between overflow-hidden rounded-3xl bg-violet p-8 text-left text-white md:row-span-3"
              >
                <motion.span aria-hidden className="absolute -right-16 -top-16 size-64 rounded-full bg-white/10" animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }} />
                <motion.span aria-hidden className="absolute -bottom-12 right-12 size-36 rotate-12 rounded-[2rem] bg-saffron" whileHover={{ rotate: 24 }} />
                <span className="relative grid size-14 place-items-center rounded-2xl bg-white text-violet"><UserRound size={26} /></span>
                <span className="relative">
                  <span className="block text-3xl font-bold tracking-[-0.03em]">{t.fromProfile}</span>
                  <span className="mt-2 block max-w-sm font-body text-[16px] leading-relaxed text-white/80">{t.fromProfileText(profile.experience.length, profile.education.length)}</span>
                  <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[14px] font-bold text-ink transition-transform group-hover:translate-x-1">{m.select.next} <ArrowRight size={16} /></span>
                </span>
              </motion.button>
            ) : (
              <motion.button
                type="button" onClick={() => pick('file')} {...dropProps}
                whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                className={cn('group relative flex min-h-[320px] flex-col justify-between overflow-hidden rounded-3xl p-8 text-left text-white transition-colors duration-300 md:row-span-2', drag ? 'bg-cobalt-deep' : 'bg-cobalt')}
              >
                <motion.span aria-hidden className="absolute -right-16 -top-16 size-64 rounded-full bg-white/10" animate={{ scale: drag ? 1.3 : 1 }} />
                <motion.span aria-hidden className="absolute -bottom-10 right-16 size-32 rotate-12 rounded-[2rem] bg-saffron" animate={{ rotate: drag ? 30 : 12, y: drag ? -10 : 0 }} />
                <span className="relative grid size-14 place-items-center rounded-2xl bg-white text-cobalt"><FileUp size={26} /></span>
                <span className="relative">
                  <span className="block text-3xl font-bold tracking-[-0.03em]">{t.import}</span>
                  <span className="mt-2 block max-w-sm font-body text-[16px] leading-relaxed text-white/75">{t.importText}</span>
                </span>
              </motion.button>
            )}

            {profile && (
              <div {...dropProps} className={cn('rounded-3xl transition-shadow', drag && 'ring-2 ring-cobalt')}>
                <Tile icon={<FileUp size={22} />} tone="bg-cobalt-soft text-cobalt-deep" title={t.importSmall} onClick={() => pick('file')}>{t.importSmallText}</Tile>
              </div>
            )}
            <Tile icon={<Linkedin size={22} />} tone="bg-violet-soft text-violet-deep" title={t.linkedin} onClick={() => pick('linkedin')}>{t.linkedinText}</Tile>
            <Tile icon={<FilePlus2 size={22} />} tone="bg-teal-soft text-teal-deep" title={t.blank} onClick={() => onPick('blank', emptyResume(siteLang))}>{t.blankText}</Tile>

            {phase.kind === 'error' && (
              <motion.p role="alert" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl bg-coral-soft px-5 py-4 text-[15px] font-medium text-coral-deep md:col-span-2">
                {phase.msg}
              </motion.p>
            )}
          </motion.div>
        ) : phase.kind === 'busy' ? (
          <motion.div key="busy" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="mt-12 rounded-3xl bg-white p-10 shadow-card">
            <div className="flex items-center gap-4">
              <Loader2 className="animate-spin text-cobalt" size={26} />
              <AnimatePresence mode="wait">
                <motion.p key={phase.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="text-2xl font-bold tracking-tight">{phase.label}</motion.p>
              </AnimatePresence>
            </div>
            <div className="mt-8 h-2 overflow-hidden rounded-full bg-cloud">
              <motion.div className="h-full rounded-full bg-cobalt" initial={{ width: 0 }} animate={{ width: `${phase.pct * 100}%` }} transition={{ duration: 1.2, ease: EASE }} />
            </div>
            <p className="mt-4 font-body text-[14px] text-mute">{t.wait}</p>
          </motion.div>
        ) : (
          <motion.div key="done" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-12 rounded-3xl bg-white p-8 shadow-card md:p-10">
            <div className="flex items-center gap-4">
              <span className="grid size-12 place-items-center rounded-2xl bg-teal text-white"><Check size={24} strokeWidth={3} /></span>
              <p className="text-2xl font-bold tracking-tight">{t.doneTitle}</p>
            </div>
            <p className="mt-6 font-body text-[16px] text-ink-2">{t.found}</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {phase.found.map((f, i) => (
                <motion.li key={f} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.15 + i * 0.08 }} className="rounded-full bg-teal-soft px-4 py-2 text-[14px] font-bold text-teal-deep">{f}</motion.li>
              ))}
            </ul>
            <p className="mt-6 font-body text-[14px] text-mute">{t.check}</p>
            {profile && (
              <label className="mt-5 flex cursor-pointer items-center gap-3 font-body text-[15px] text-ink-2">
                <input type="checkbox" checked={addToProfile} onChange={(e) => setAddToProfile(e.target.checked)} className="size-4 accent-[var(--color-cobalt)]" />
                {t.addToProfile}
              </label>
            )}
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" onClick={() => onPick(source, phase.data)}>{t.continue} <ArrowRight size={17} /></Button>
              <Button size="lg" variant="ghost" onClick={() => setPhase({ kind: 'idle' })}>{t.another}</Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Tile({ icon, tone, title, children, onClick }: { icon: React.ReactNode; tone: string; title: string; children: React.ReactNode; onClick: () => void }) {
  return (
    <motion.button type="button" onClick={onClick} whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }} className="flex h-full w-full items-start gap-5 rounded-3xl bg-white p-7 text-left shadow-card ring-1 ring-black/5 transition-shadow hover:shadow-lift">
      <span className={cn('grid size-12 flex-none place-items-center rounded-2xl', tone)}>{icon}</span>
      <span>
        <span className="block text-xl font-bold tracking-[-0.02em]">{title}</span>
        <span className="mt-1.5 block font-body text-[15px] leading-relaxed text-mute">{children}</span>
      </span>
    </motion.button>
  );
}

/* ── what to include (from the profile) ─────────────────────────────── */

function SelectStep({ m, profile, draft, setDraft, onBack, onNext }: {
  m: WizardMessages; profile: ProfileData; draft: Draft; setDraft: React.Dispatch<React.SetStateAction<Draft>>; onBack: () => void; onNext: () => void;
}) {
  const t = m.select;
  const sel = draft.selection;
  const toggle = (k: 'experience' | 'education', id: string) =>
    setDraft((d) => ({ ...d, selection: { ...d.selection, [k]: d.selection[k].includes(id) ? d.selection[k].filter((x) => x !== id) : [...d.selection[k], id] } }));
  const setAll = (k: 'experience' | 'education', on: boolean) =>
    setDraft((d) => ({ ...d, selection: { ...d.selection, [k]: on ? profile[k].map((x) => x.id) : [] } }));
  const range = (e: { from: string; to: string; current: boolean }) => [e.from, e.current ? t.present : e.to].filter(Boolean).join(' – ');
  const ok = sel.experience.length + sel.education.length > 0;

  const group = (k: 'experience' | 'education', title: string, items: { id: string; title: string; sub: string }[]) => items.length > 0 && (
    <section className="mt-10">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-bold tracking-[-0.02em]">{title}</h2>
        <div className="flex gap-1 text-[13px] font-bold">
          <button type="button" onClick={() => setAll(k, true)} className="rounded-full px-3 py-1.5 text-cobalt hover:bg-white">{t.all}</button>
          <button type="button" onClick={() => setAll(k, false)} className="rounded-full px-3 py-1.5 text-mute hover:bg-white hover:text-ink">{t.none}</button>
        </div>
      </div>
      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {items.map((it, i) => {
          const on = sel[k].includes(it.id);
          return (
            <motion.li key={it.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04, duration: 0.5, ease: EASE }}>
              <button
                type="button" onClick={() => toggle(k, it.id)} aria-pressed={on}
                className={cn('flex w-full items-center gap-4 rounded-2xl p-5 text-left transition-[background-color,box-shadow,opacity] duration-300', on ? 'bg-white shadow-card ring-2 ring-cobalt' : 'bg-white/50 opacity-70 ring-1 ring-line hover:opacity-100')}
              >
                <motion.span animate={{ scale: on ? 1 : 0.85, backgroundColor: on ? 'var(--color-cobalt)' : 'rgba(0,0,0,0)' }} className={cn('grid size-7 flex-none place-items-center rounded-full', !on && 'ring-2 ring-line')}>
                  {on && <Check size={15} strokeWidth={3} className="text-white" />}
                </motion.span>
                <span className="min-w-0">
                  <span className="block truncate text-[16px] font-bold">{it.title}</span>
                  <span className="block truncate font-body text-[14px] text-mute">{it.sub}</span>
                </span>
              </button>
            </motion.li>
          );
        })}
      </ul>
    </section>
  );

  return (
    <div>
      <h1 className="text-[clamp(2.4rem,5.4vw,4.4rem)] font-bold leading-[0.98] tracking-[-0.045em]">{t.title}</h1>
      <p className="mt-5 max-w-2xl font-body text-lg leading-relaxed text-mute">{t.intro}</p>
      {group('experience', t.experience, profile.experience.map((e) => ({ id: e.id, title: e.role || e.company, sub: [e.company, range(e)].filter(Boolean).join(' · ') })))}
      {group('education', t.education, profile.education.map((e) => ({ id: e.id, title: e.degree || e.institution, sub: [e.institution, range(e)].filter(Boolean).join(' · ') })))}
      <p className="mt-8 max-w-2xl font-body text-[14px] text-mute">{t.also}</p>
      <Nav m={m} onBack={onBack} next={
        <div className="flex items-center gap-4">
          {!ok && <span className="text-[14px] font-medium text-coral-deep">{t.nothing}</span>}
          <Button size="lg" onClick={onNext} disabled={!ok}>{t.next} <ArrowRight size={17} /></Button>
        </div>
      } />
    </div>
  );
}

/* ── goal: role, level, country ─────────────────────────────────────── */

function GoalStep({ m, draft, setDraft, askName, onBack, onNext }: {
  m: WizardMessages; draft: Draft; setDraft: React.Dispatch<React.SetStateAction<Draft>>; askName: boolean; onBack: () => void; onNext: () => void;
}) {
  const t = m.goal;
  const locale = useLocale();
  const p = draft.data.personal;
  const set = (k: 'firstName' | 'lastName' | 'title', v: string) =>
    setDraft((d) => ({ ...d, data: { ...d.data, personal: { ...d.data.personal, [k]: v } } }));
  const ok = p.title.trim().length > 1 && (!askName || p.firstName.trim().length > 0);
  const conv = conventionFor(draft.country);
  const contentLang = draft.data.lang;
  const known = (COUNTRY_CODES as readonly string[]).includes(draft.country);

  return (
    <div className="grid gap-14 lg:grid-cols-[1fr_0.8fr]">
      <div>
        <h1 className="text-[clamp(2.4rem,5.4vw,4.4rem)] font-bold leading-[0.98] tracking-[-0.045em]">{t.title}</h1>
        <p className="mt-5 max-w-xl font-body text-lg leading-relaxed text-mute">{t.intro}</p>

        <form className="mt-12 space-y-6" onSubmit={(e) => { e.preventDefault(); if (ok) onNext(); }}>
          <BigField label={t.role} value={p.title} onChange={(v) => set('title', v)} placeholder={t.rolePh} autoFocus />
          <div className="flex flex-wrap gap-2">
            {t.ideas.map((r) => (
              <button key={r} type="button" onClick={() => set('title', r)} className={cn('rounded-full px-3.5 py-1.5 text-[13px] font-bold transition-colors', p.title === r ? 'bg-ink text-white' : 'bg-white text-ink-2 ring-1 ring-line hover:ring-ink/30')}>{r}</button>
            ))}
          </div>
          {askName && (
            <div className="grid gap-4 sm:grid-cols-2">
              <BigField label={t.firstName} value={p.firstName} onChange={(v) => set('firstName', v)} autoComplete="given-name" />
              <BigField label={t.lastName} value={p.lastName} onChange={(v) => set('lastName', v)} autoComplete="family-name" />
            </div>
          )}
          <fieldset>
            <legend className="mb-3 text-[13px] font-bold text-ink-2">{t.level}</legend>
            <LayoutGroup id="lvl">
              <div className="flex flex-wrap gap-2">
                {LEVELS.map((l) => (
                  <button key={l} type="button" onClick={() => setDraft((d) => ({ ...d, level: l }))} aria-pressed={draft.level === l} className={cn('relative rounded-full px-4 py-2.5 text-[14px] font-bold', draft.level === l ? 'text-white' : 'bg-white text-ink-2 ring-1 ring-line')}>
                    {draft.level === l && <motion.span layoutId="lvl" className="absolute inset-0 rounded-full bg-cobalt" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
                    <span className="relative">{m.levels[l]}</span>
                  </button>
                ))}
              </div>
            </LayoutGroup>
          </fieldset>
          <label className="block">
            <span className="mb-2 block text-[13px] font-bold text-ink-2">{t.country}</span>
            <select value={draft.country} onChange={(e) => setDraft((d) => ({ ...d, country: e.target.value }))} className="h-14 w-full rounded-2xl border border-line bg-white px-4 text-[17px] font-medium outline-none focus:border-cobalt focus:shadow-[0_0_0_4px_rgb(47_69_255/0.12)] sm:w-auto sm:min-w-[18rem]">
              {COUNTRY_CODES.map((c) => <option key={c} value={c}>{countryName(c, INTL[locale])}</option>)}
              {!known && <option value={draft.country}>{countryName(draft.country, INTL[locale])}</option>}
            </select>
          </label>
          <AnimatePresence>
            {conv.lang !== contentLang && (
              <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden font-body text-[14px] text-mute">
                {t.langHint(countryName(draft.country, INTL[locale]), m.langNames[conv.lang])}
              </motion.p>
            )}
          </AnimatePresence>
          <Nav m={m} onBack={onBack} next={<Button size="lg" type="submit" disabled={!ok}>{t.next} <ArrowRight size={17} /></Button>} />
        </form>
      </div>

      <div className="hidden lg:block">
        <div className="sticky top-28 rounded-3xl bg-white p-8 shadow-card">
          <p className="text-[13px] font-bold text-mute">{t.preview}</p>
          <motion.p layout className="mt-6 text-4xl font-bold leading-tight tracking-[-0.035em]">
            {`${p.firstName} ${p.lastName}`.trim() || t.yourName}
          </motion.p>
          <motion.p layout className="mt-2 text-lg font-bold" style={{ color: ACCENT_HEX[draft.accent].main }}>{p.title || t.yourRole}</motion.p>
          <div className="mt-8 space-y-2.5">
            {[0.92, 0.78, 0.86, 0.6].map((w, i) => <div key={i} className="h-2.5 rounded-full bg-cloud" style={{ width: `${w * 100}%` }} />)}
          </div>
          <AnimatePresence mode="wait">
            <motion.p key={draft.level} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mt-8 rounded-2xl bg-saffron-soft px-4 py-3 font-body text-[14px] leading-relaxed text-ink-2">{m.tips[draft.level]}</motion.p>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function BigField({ label, value, onChange, ...rest }: { label: string; value: string; onChange: (v: string) => void } & Omit<React.ComponentProps<'input'>, 'value' | 'onChange'>) {
  return (
    <label className="block">
      <span className="mb-2 block text-[13px] font-bold text-ink-2">{label}</span>
      <input
        value={value} onChange={(e) => onChange(e.target.value)}
        className="h-14 w-full rounded-2xl border border-line bg-white px-5 text-[17px] font-medium outline-none transition-[border-color,box-shadow] placeholder:font-normal placeholder:text-mute/60 focus:border-cobalt focus:shadow-[0_0_0_4px_rgb(47_69_255/0.12)]"
        {...rest}
      />
    </label>
  );
}

function Nav({ m, onBack, next }: { m: WizardMessages; onBack: () => void; next: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 pt-6">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-[15px] font-bold text-ink-2 hover:bg-white"><ArrowLeft size={17} /> {m.back}</button>
      {next}
    </div>
  );
}

/* ── template ───────────────────────────────────────────────────────── */

const isThin = (d: ResumeData) => d.experience.length === 0 && d.education.length === 0 && !d.summary;

function TemplateStep({ m, draft, setDraft, preview: built, onBack, onFinish, creating, err, signedIn }: {
  m: WizardMessages; draft: Draft; setDraft: React.Dispatch<React.SetStateAction<Draft>>; preview: ResumeData; onBack: () => void; onFinish: () => void;
  creating: boolean; err: string | null; signedIn: boolean;
}) {
  const t = m.template;
  const locale = useLocale();
  const thin = isThin(built);
  // With an empty CV the thumbnails would be blank pages: show the sample
  // content under the user's own name and role instead.
  const preview = useMemo<ResumeData>(() => {
    const p = built.personal;
    if (!thin) return built;
    const s = sampleFor(locale);
    return { ...s, personal: { ...s.personal, firstName: p.firstName || s.personal.firstName, lastName: p.lastName || (p.firstName ? '' : s.personal.lastName), title: p.title || s.personal.title } };
  }, [built, thin, locale]);
  const selected = getTemplate(draft.template);
  const noPhoto = conventionFor(draft.country).photo === 'avoid';

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-[clamp(2.4rem,5.4vw,4.4rem)] font-bold leading-[0.98] tracking-[-0.045em]">{t.title}</h1>
          <p className="mt-5 max-w-xl font-body text-lg leading-relaxed text-mute">{thin ? t.sample : t.own} {t.later}</p>
          {noPhoto && selected.photo && <p className="mt-3 max-w-xl font-body text-[14px] text-mute">{t.photoAvoid}</p>}
        </div>
        <div className="flex gap-1.5 rounded-full bg-white p-1.5 shadow-card" role="radiogroup" aria-label={t.color}>
          {ACCENTS.map((a) => (
            <button key={a} type="button" role="radio" aria-checked={draft.accent === a} aria-label={ACCENT_NAMES[locale][a]} onClick={() => setDraft((d) => ({ ...d, accent: a }))} className="relative grid size-9 place-items-center">
              {draft.accent === a && <motion.span layoutId="wiz-accent" className="absolute inset-0 rounded-full ring-2 ring-ink" transition={{ type: 'spring', stiffness: 500, damping: 34 }} />}
              <span className="size-6 rounded-full" style={{ background: ACCENT_HEX[a].main }} />
            </button>
          ))}
        </div>
      </div>

      <ul className="mt-12 grid grid-cols-2 gap-x-5 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
        {TEMPLATES.map((tp, i) => {
          const on = tp.id === draft.template;
          return (
            <motion.li key={tp.id} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: Math.min(i, 8) * 0.04 }}>
              <button type="button" onClick={() => setDraft((d) => ({ ...d, template: tp.id }))} className="group block w-full text-left" aria-pressed={on}>
                <div className={cn('relative rounded-2xl p-2.5 transition-[background-color,box-shadow] duration-300', on ? 'bg-white shadow-lift' : 'hover:bg-white/70')}>
                  {on && <motion.span layoutId="wiz-tpl" className="absolute inset-0 rounded-2xl ring-[3px]" style={{ ['--tw-ring-color' as string]: ACCENT_HEX[draft.accent].main }} transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <div className="shadow-paper transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:-translate-y-1">
                    <TemplateThumb id={tp.id} accent={draft.accent} data={preview} />
                  </div>
                  {on && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute right-4 top-4 grid size-8 place-items-center rounded-full text-white shadow-lift" style={{ background: ACCENT_HEX[draft.accent].main }}>
                      <Check size={16} strokeWidth={3} />
                    </motion.span>
                  )}
                </div>
                <p className="mt-3 px-1 text-[15px] font-bold">{tp.name}</p>
              </button>
            </motion.li>
          );
        })}
      </ul>

      {typeof document !== 'undefined' && createPortal(<div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-[15px] font-bold text-ink-2 hover:bg-cloud"><ArrowLeft size={17} /> {m.back}</button>
          <div className="flex items-center gap-4">
            {err && <p role="alert" className="text-[14px] font-medium text-coral-deep">{err}</p>}
            <p className="hidden text-[14px] text-mute sm:block"><span className="font-bold text-ink">{selected.name}</span>, {ACCENT_NAMES[locale][draft.accent].toLowerCase()}</p>
            <Button size="lg" onClick={onFinish} disabled={creating}>
              {creating ? <Loader2 size={18} className="animate-spin" /> : signedIn ? t.open : t.save}
              {!creating && <ArrowRight size={17} />}
            </Button>
          </div>
        </div>
      </div>, document.body)}
    </div>
  );
}
