'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useSpring, useTransform } from 'motion/react';
import { ArrowRight, Check, CloudOff, FileUp, Loader2, RefreshCw, X } from 'lucide-react';
import type { ProfileData, ResumeData } from '@/lib/resume/schema';
import { profileCompleteness } from '@/lib/profile/assemble';
import { api, ApiError } from '@/lib/client/api';
import { extractFile, ImportError } from '@/lib/import/extract';
import { defineMessages } from '@/lib/i18n';
import { useHref, useT } from '@/lib/i18n/client';
import {
  CertificationsForm, CustomForm, EducationForm, ExperienceForm, LanguagesForm, PersonalForm, SectionCard, SkillsForm, SummaryForm,
  sectionsDone, useSectionUi, type SectionId,
} from '@/components/editor/forms';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;
const SAVE_MS = 900;
type Save = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict';
type Next = ReturnType<typeof profileCompleteness>['next'];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const messages = defineMessages(
  {
    title: 'Il tuo profilo',
    intro: 'Tutta la tua carriera in un posto solo. Ogni nuovo CV parte da qui e prende solo quello che serve per quella candidatura.',
    create: 'Crea un CV da questo profilo',
    import: 'Importa da un CV',
    importHint: 'PDF o Word: aggiungiamo solo quello che il profilo non ha.',
    reading: 'Leggo il file',
    parsing: 'Riconosco le sezioni',
    merging: 'Aggiungo al profilo',
    importFailed: 'Non siamo riusciti a leggere il file. Riprova con un altro PDF o Word.',
    added: (a: { experience: number; education: number; skills: number; languages: number; certifications: number }) => {
      const parts = [
        a.experience && plural(a.experience, 'esperienza', 'esperienze'),
        a.education && plural(a.education, 'titolo di studio', 'titoli di studio'),
        a.skills && plural(a.skills, 'competenza', 'competenze'),
        a.languages && plural(a.languages, 'lingua', 'lingue'),
        a.certifications && plural(a.certifications, 'certificazione', 'certificazioni'),
      ].filter(Boolean);
      return parts.length ? `Aggiunto al profilo: ${parts.join(', ')}.` : 'Il profilo aveva già tutto quello che c’era nel file.';
    },
    complete: 'Il profilo è completo: ogni CV che crei parte già pronto.',
    next: {
      name: 'Per cominciare, nome e cognome.',
      contacts: 'Aggiungi un’email e un telefono o la città: servono su ogni CV.',
      title: 'Aggiungi il titolo professionale, ad esempio “Responsabile acquisti”.',
      experience: 'Descrivi almeno un’esperienza con attività e risultati: è la parte che i selezionatori leggono per prima.',
      education: 'Aggiungi il titolo di studio più recente.',
      skills: 'Arriva ad almeno cinque competenze.',
      summary: 'Scrivi due o tre frasi di presentazione.',
      languages: 'Aggiungi le lingue che conosci, anche solo la tua.',
    } satisfies Record<NonNullable<Next>, string>,
    percent: (n: number) => `Profilo completo al ${n}%`,
    save: { saved: 'Salvato', dirty: 'Modifiche', saving: 'Salvataggio', error: 'Non salvato, riprovo', conflict: 'Modificato altrove' },
    conflict: 'Il profilo è stato modificato in un’altra scheda o da un CV.',
    reload: 'Carica la versione più recente',
    overwrite: 'Tieni questa',
    close: 'Chiudi',
    personalHint: 'Data di nascita e nazionalità compaiono solo nei CV che le richiedono, come Europass e i concorsi pubblici.',
  },
  {
    title: 'Your profile',
    intro: 'Your whole career in one place. Every new CV starts from here and takes only what that application needs.',
    create: 'Create a CV from this profile',
    import: 'Import from a CV',
    importHint: 'PDF or Word: we only add what your profile does not have yet.',
    reading: 'Reading the file',
    parsing: 'Finding the sections',
    merging: 'Adding to your profile',
    importFailed: 'We could not read that file. Try another PDF or Word document.',
    added: (a: { experience: number; education: number; skills: number; languages: number; certifications: number }) => {
      const parts = [
        a.experience && plural(a.experience, 'role', 'roles'),
        a.education && plural(a.education, 'qualification', 'qualifications'),
        a.skills && plural(a.skills, 'skill', 'skills'),
        a.languages && plural(a.languages, 'language', 'languages'),
        a.certifications && plural(a.certifications, 'certification', 'certifications'),
      ].filter(Boolean);
      return parts.length ? `Added to your profile: ${parts.join(', ')}.` : 'Your profile already had everything in that file.';
    },
    complete: 'Your profile is complete: every CV you create starts ready to go.',
    next: {
      name: 'To start, your first and last name.',
      contacts: 'Add an email and a phone number or city: every CV needs them.',
      title: 'Add your job title, for example “Procurement Manager”.',
      experience: 'Describe at least one role with what you did and achieved: it is what recruiters read first.',
      education: 'Add your most recent qualification.',
      skills: 'Get to at least five skills.',
      summary: 'Write two or three sentences about yourself.',
      languages: 'Add the languages you speak, even if it is just one.',
    },
    percent: (n: number) => `Profile ${n}% complete`,
    save: { saved: 'Saved', dirty: 'Unsaved changes', saving: 'Saving', error: 'Not saved, retrying', conflict: 'Changed elsewhere' },
    conflict: 'Your profile was changed in another tab or from a CV.',
    reload: 'Load the latest version',
    overwrite: 'Keep this one',
    close: 'Close',
    personalHint: 'Date of birth and nationality only appear on CVs that ask for them, such as Europass.',
  },
);

const SECTIONS: SectionId[] = ['personal', 'summary', 'experience', 'education', 'skills', 'languages', 'certifications', 'custom'];
const NEXT_SECTION: Record<NonNullable<Next>, SectionId> = {
  name: 'personal', contacts: 'personal', title: 'personal', experience: 'experience', education: 'education', skills: 'skills', summary: 'summary', languages: 'languages',
};

export function Profile({ initial, updatedAt }: { initial: ProfileData; updatedAt: string }) {
  const m = useT(messages);
  const to = useHref();
  const ui = useSectionUi();
  const [profile, setProfile] = useState(initial);
  const [save, setSave] = useState<Save>('saved');
  const [open, setOpen] = useState<SectionId | null>(initial.experience.length ? null : 'personal');
  const [toast, setToast] = useState<string | null>(null);

  /* ── autosave: whole profile, debounced, guarded by the version it started from ── */
  const ref = useRef(profile);
  ref.current = profile;
  const saved = useRef(JSON.stringify(initial));
  const base = useRef(updatedAt);
  const inflight = useRef<Promise<boolean> | null>(null);

  const persist = useCallback(async (force = false): Promise<boolean> => {
    const body = JSON.stringify(ref.current);
    if (body === saved.current && !force) { setSave('saved'); return true; }
    if (inflight.current) await inflight.current;
    setSave('saving');
    const p = api<{ updatedAt: string }>('/api/me/profile', { method: 'PUT', json: { profile: ref.current, baseUpdatedAt: base.current, force } })
      .then((r) => {
        saved.current = body;
        base.current = new Date(r.updatedAt).toISOString();
        setSave(JSON.stringify(ref.current) === body ? 'saved' : 'dirty');
        return true;
      })
      .catch((e) => { setSave(e instanceof ApiError && e.code === 'CONFLICT' ? 'conflict' : 'error'); return false; })
      .finally(() => { inflight.current = null; });
    inflight.current = p;
    return p;
  }, []);

  useEffect(() => {
    if (save === 'conflict') return;
    if (JSON.stringify(profile) === saved.current) return;
    setSave('dirty');
    const t = setTimeout(() => { void persist(); }, SAVE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, persist]);

  // A failed save retries every few seconds until it goes through.
  useEffect(() => {
    if (save !== 'error') return;
    const t = setTimeout(() => { void persist(); }, 4000);
    return () => clearTimeout(t);
  }, [save, persist]);

  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (JSON.stringify(ref.current) === saved.current) return;
      void persist();
      e.preventDefault();
    };
    window.addEventListener('beforeunload', before);
    return () => window.removeEventListener('beforeunload', before);
  }, [persist]);

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t); }, [toast]);

  const set = useCallback((fn: (d: ProfileData) => ProfileData) => setProfile((p) => fn(p)), []);

  /** Replaces the local profile with one the server just wrote. */
  const adopt = (p: ProfileData, at: string) => {
    saved.current = JSON.stringify(p);
    base.current = new Date(at).toISOString();
    setProfile(p);
    setSave('saved');
  };

  async function reload() {
    const r = await api<{ profile: ProfileData; profileUpdatedAt: string }>('/api/me');
    adopt(r.profile, r.profileUpdatedAt);
  }

  const { ratio, next } = useMemo(() => profileCompleteness(profile), [profile]);
  const done = sectionsDone(profile);

  const jump = (s: SectionId) => {
    setOpen(s);
    setTimeout(() => document.getElementById(`sec-${s}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="text-[clamp(2.2rem,4.4vw,3.4rem)] font-bold leading-[1] tracking-[-0.04em]">
            {m.title}
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15, duration: 0.6 }} className="mt-3 max-w-xl font-body text-[16px] leading-relaxed text-mute">{m.intro}</motion.p>
        </div>
        <SaveBadge state={save} labels={m.save} />
      </div>

      <AnimatePresence>
        {save === 'conflict' && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl bg-saffron-soft px-5 py-4 text-[14px]">
              <span className="flex-1 font-medium text-ink">{m.conflict}</span>
              <button type="button" onClick={() => void reload()} className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 font-bold text-white hover:bg-ink-2"><RefreshCw size={14} /> {m.reload}</button>
              <button type="button" onClick={() => void persist(true)} className="rounded-full px-3 py-2 font-bold text-ink-2 hover:bg-white">{m.overwrite}</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Meter ratio={ratio} label={m.percent} sentence={next ? m.next[next] : m.complete} onNext={next ? () => jump(NEXT_SECTION[next]) : undefined} />

      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.6, ease: EASE }} className="mt-6 flex flex-wrap items-center gap-3">
        <Link href={to('create')} className="group inline-flex h-12 items-center gap-2 rounded-full bg-cobalt px-6 text-[15px] font-bold text-white shadow-[0_14px_30px_-12px_rgb(47_69_255/0.7)] transition hover:bg-cobalt-deep">
          {m.create} <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-1" />
        </Link>
        <Importer
          labels={m}
          flush={() => persist()}
          onMerged={(r) => { adopt(r.profile, r.updatedAt); setToast(m.added(r.added)); }}
          onError={setToast}
        />
      </motion.div>

      <div className="mt-10 space-y-3">
        {SECTIONS.map((s, i) => (
          <motion.div key={s} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 + i * 0.05, duration: 0.6, ease: EASE }}>
            <SectionCard id={s} {...ui(s)} done={done[s]} open={open === s} onToggle={() => setOpen(open === s ? null : s)}>
              {s === 'personal' && (
                <>
                  <PersonalForm data={profile} set={set} europass />
                  <p className="mt-4 text-[12.5px] text-mute">{m.personalHint}</p>
                </>
              )}
              {s === 'summary' && <SummaryForm data={profile} set={set} />}
              {s === 'experience' && <ExperienceForm data={profile} set={set} />}
              {s === 'education' && <EducationForm data={profile} set={set} />}
              {s === 'skills' && <SkillsForm data={profile} set={set} />}
              {s === 'languages' && <LanguagesForm data={profile} set={set} />}
              {s === 'certifications' && <CertificationsForm data={profile} set={set} />}
              {s === 'custom' && <CustomForm data={profile} set={set} />}
            </SectionCard>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div role="status" initial={{ opacity: 0, y: 30, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: 20, x: '-50%' }} className="fixed bottom-24 left-1/2 z-50 flex max-w-[92vw] items-center gap-3 rounded-2xl bg-ink px-5 py-3.5 text-[14px] font-medium text-white shadow-lift lg:bottom-8">
            {toast}
            <button type="button" onClick={() => setToast(null)} className="text-white/60 hover:text-white" aria-label={m.close}><X size={16} /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── completeness: one bar and one plain sentence ─────────────────── */

function Meter({ ratio, label, sentence, onNext }: { ratio: number; label: (n: number) => string; sentence: string; onNext?: () => void }) {
  const pct = Math.round(ratio * 100);
  const spring = useSpring(0, { stiffness: 70, damping: 18 });
  useEffect(() => { spring.set(ratio); }, [ratio, spring]);
  const width = useTransform(spring, (v) => `${Math.max(2, v * 100)}%`);
  const hue = ratio >= 1 ? 'bg-teal' : ratio >= 0.6 ? 'bg-cobalt' : 'bg-coral';
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.6, ease: EASE }} className="mt-8 rounded-3xl bg-white p-6 shadow-card ring-1 ring-black/[0.04]">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-[15px] font-bold">{label(pct)}</p>
        <AnimatePresence mode="wait">
          <motion.span key={pct} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="text-2xl font-black tabular-nums tracking-tight">{pct}%</motion.span>
        </AnimatePresence>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-cloud">
        <motion.div style={{ width }} className={cn('h-full rounded-full transition-colors duration-700', hue)} />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={sentence} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3 }}>
          {onNext ? (
            <button type="button" onClick={onNext} className="group mt-3 inline-flex items-center gap-1.5 text-left font-body text-[14.5px] text-ink-2 hover:text-ink">
              {sentence} <ArrowRight size={15} className="flex-none text-cobalt transition-transform group-hover:translate-x-1" />
            </button>
          ) : (
            <p className="mt-3 inline-flex items-center gap-1.5 font-body text-[14.5px] text-teal-deep"><Check size={15} /> {sentence}</p>
          )}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}

/* ── import from a CV file into the profile ───────────────────────── */

type Merge = { added: { experience: number; education: number; skills: number; languages: number; certifications: number }; profile: ProfileData; updatedAt: string };

function Importer({ labels, flush, onMerged, onError }: {
  labels: (typeof messages)['it']; flush: () => Promise<boolean>; onMerged: (r: Merge) => void; onError: (msg: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  async function handle(file: File) {
    try {
      setBusy(labels.reading);
      const { text, photo } = await extractFile(file);
      setBusy(labels.parsing);
      const { resume } = await api<{ resume: ResumeData }>('/api/ai/parse', { method: 'POST', json: { text, source: 'cv' } });
      if (photo) resume.personal.photo = photo;
      setBusy(labels.merging);
      // Local edits go first, so the merge starts from what is on screen.
      await flush();
      onMerged(await api<Merge>('/api/me/profile', { method: 'POST', json: { cv: resume } }));
    } catch (e) {
      onError(e instanceof ImportError || e instanceof ApiError ? e.message : labels.importFailed);
    } finally { setBusy(null); }
  }
  return (
    <>
      <input
        ref={input} type="file" className="hidden"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void handle(f); e.target.value = ''; }}
      />
      <button type="button" onClick={() => input.current?.click()} disabled={busy !== null} title={labels.importHint} className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-bold text-ink shadow-card ring-1 ring-black/[0.05] transition hover:shadow-lift disabled:opacity-80">
        {busy ? <Loader2 size={17} className="animate-spin" /> : <FileUp size={17} />} {busy ?? labels.import}
      </button>
    </>
  );
}

function SaveBadge({ state, labels }: { state: Save; labels: Record<Save, string> }) {
  const look: Record<Save, [React.ReactNode, string]> = {
    saved: [<Check key="i" size={13} strokeWidth={3} />, 'text-teal-deep'],
    dirty: [<span key="i" className="size-1.5 rounded-full bg-mute" />, 'text-mute'],
    saving: [<Loader2 key="i" size={13} className="animate-spin" />, 'text-mute'],
    error: [<CloudOff key="i" size={13} />, 'text-coral-deep'],
    conflict: [<CloudOff key="i" size={13} />, 'text-saffron-deep'],
  };
  const [icon, cls] = look[state];
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span key={state} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className={cn('inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12.5px] font-bold shadow-card', cls)}>
        {icon}{labels[state]}
      </motion.span>
    </AnimatePresence>
  );
}
