'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createPortal } from 'react-dom';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, FilePlus2, FileUp, Linkedin, Loader2, X } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { TemplateThumb } from '@/components/cv/TemplateThumb';
import { TEMPLATES, getTemplate } from '@/templates/registry';
import { ACCENT_HEX } from '@/templates/tokens';
import { SAMPLE } from '@/templates/sample';
import { emptyResume, defaultDesign, ACCENTS, type Accent, type ResumeData } from '@/lib/resume/schema';
import { extractFile, ImportError } from '@/lib/import/extract';
import { api, ApiError } from '@/lib/client/api';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;
const DRAFT_KEY = 'pc_draft_v1';
type Source = 'file' | 'linkedin' | 'blank';
type Step = 0 | 1 | 2;
type Draft = { data: ResumeData; template: string; accent: Accent; source: Source | null };

const STEPS = ['Punto di partenza', 'Il tuo obiettivo', 'Il modello'];
const LEVELS = ['Primo impiego', 'Da 1 a 5 anni', 'Oltre 5 anni', 'Ruolo direttivo'] as const;
const ROLE_IDEAS = ['Impiegato amministrativo', 'Addetta alle vendite', 'Sviluppatore software', 'Infermiera', 'Marketing manager', 'Cameriere', 'Contabile', 'Magazziniere'];

export function Wizard({ signedIn, initialTemplate, initialAccent, resume }: {
  signedIn: boolean; initialTemplate?: string; initialAccent?: string; resume: boolean;
}) {
  const router = useRouter();
  const startT = initialTemplate ? getTemplate(initialTemplate) : TEMPLATES[0];
  const [step, setStep] = useState<Step>(0);
  const [dir, setDir] = useState(1);
  const [draft, setDraft] = useState<Draft>(() => ({
    data: emptyResume('IT'),
    template: startT.id,
    accent: (ACCENTS as readonly string[]).includes(initialAccent ?? '') ? (initialAccent as Accent) : startT.defaults.accent,
    source: null,
  }));
  const [level, setLevel] = useState<(typeof LEVELS)[number] | null>(null);
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const go = (s: Step) => { setDir(s > step ? 1 : -1); setStep(s); setErr(null); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const create = useCallback(async (d: Draft) => {
    setCreating(true); setErr(null);
    try {
      const t = getTemplate(d.template);
      const { id } = await api<{ id: string }>('/api/resumes', {
        method: 'POST',
        json: {
          title: d.data.personal.title ? `CV ${d.data.personal.title}` : undefined,
          data: d.data,
          design: { ...defaultDesign(), template: t.id, accent: d.accent, font: t.defaults.font, showPhoto: t.photo && Boolean(d.data.personal.photo) },
        },
      });
      localStorage.removeItem(DRAFT_KEY);
      router.push(`/editor/${id}`);
    } catch (e) {
      setCreating(false);
      if (e instanceof ApiError && e.status === 401) { saveAndSignup(d); return; }
      setErr(e instanceof Error ? e.message : 'Non è stato possibile creare il CV.');
    }
  }, [router]);

  // Back from sign-up with a saved draft: create it straight away.
  const resumed = useRef(false);
  useEffect(() => {
    if (!resume || resumed.current) return;
    resumed.current = true;
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return;
    try {
      const d = JSON.parse(raw) as Draft;
      setDraft(d); setStep(2);
      if (signedIn) void create(d);
    } catch { localStorage.removeItem(DRAFT_KEY); }
  }, [resume, signedIn, create]);

  function saveAndSignup(d: Draft) {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    router.push(`/registrati?next=${encodeURIComponent('/crea-cv?riprendi=1')}`);
  }

  const finish = () => (signedIn ? create(draft) : saveAndSignup(draft));

  return (
    <div className="min-h-svh bg-cloud">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-cloud/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5">
          <Link href="/" aria-label="ProntoCurriculum, pagina iniziale"><Logo /></Link>
          <ol className="hidden items-center gap-2 md:flex" aria-label="Passaggi">
            {STEPS.map((s, i) => (
              <li key={s} className="flex items-center gap-2">
                <span className={cn('grid size-7 place-items-center rounded-full text-[12px] font-bold transition-colors duration-500', i < step ? 'bg-teal text-white' : i === step ? 'bg-ink text-white' : 'bg-line text-mute')}>
                  {i < step ? <Check size={14} strokeWidth={3} /> : i + 1}
                </span>
                <span className={cn('text-[14px] font-bold transition-colors', i === step ? 'text-ink' : 'text-mute')}>{s}</span>
                {i < STEPS.length - 1 && <span className="mx-2 h-px w-8 bg-line" />}
              </li>
            ))}
          </ol>
          <Link href={signedIn ? '/area-personale' : '/'} className="grid size-10 place-items-center rounded-full text-mute hover:bg-white hover:text-ink" aria-label="Esci dalla creazione"><X size={20} /></Link>
        </div>
        <motion.div className="h-[3px] origin-left bg-cobalt" animate={{ scaleX: (step + 1) / STEPS.length }} transition={{ duration: 0.8, ease: EASE }} />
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
            {step === 0 && (
              <StartStep
                onPick={(source, data) => { setDraft((d) => ({ ...d, source, data: data ?? d.data })); go(1); }}
              />
            )}
            {step === 1 && (
              <GoalStep
                draft={draft} setDraft={setDraft} level={level} setLevel={setLevel}
                onBack={() => go(0)} onNext={() => go(2)}
              />
            )}
            {step === 2 && (
              <TemplateStep
                draft={draft} setDraft={setDraft} onBack={() => go(1)} onFinish={finish}
                creating={creating} err={err} signedIn={signedIn}
              />
            )}
          </motion.section>
        </AnimatePresence>
      </main>
    </div>
  );
}

/* ── Step 1: where to start ─────────────────────────────────────────── */

type Phase = { kind: 'idle' } | { kind: 'busy'; label: string; pct: number } | { kind: 'done'; data: ResumeData; found: string[] } | { kind: 'error'; msg: string };

function StartStep({ onPick }: { onPick: (s: Source, data?: ResumeData) => void }) {
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [source, setSource] = useState<Source>('file');
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function handle(file: File, src: Source) {
    setSource(src);
    setPhase({ kind: 'busy', label: 'Leggo il file', pct: 0.2 });
    try {
      const { text, photo } = await extractFile(file);
      setPhase({ kind: 'busy', label: 'Riconosco le sezioni', pct: 0.55 });
      const { resume } = await api<{ resume: ResumeData }>('/api/ai/parse', { method: 'POST', json: { text, source: src === 'linkedin' ? 'linkedin' : 'cv' } });
      if (photo) resume.personal.photo = photo;
      setPhase({ kind: 'busy', label: 'Quasi fatto', pct: 0.95 });
      await new Promise((r) => setTimeout(r, 350));
      const found = [
        resume.personal.firstName && `${resume.personal.firstName} ${resume.personal.lastName}`.trim(),
        resume.experience.length && `${resume.experience.length} ${resume.experience.length === 1 ? 'esperienza' : 'esperienze'}`,
        resume.education.length && `${resume.education.length} ${resume.education.length === 1 ? 'titolo di studio' : 'titoli di studio'}`,
        resume.skills.length && `${resume.skills.length} competenze`,
        resume.languages.length && `${resume.languages.length} ${resume.languages.length === 1 ? 'lingua' : 'lingue'}`,
        photo && 'la foto',
      ].filter(Boolean) as string[];
      setPhase({ kind: 'done', data: resume, found });
    } catch (e) {
      setPhase({ kind: 'error', msg: e instanceof ImportError || e instanceof ApiError ? e.message : 'Non siamo riusciti a leggere il file. Riprova o compila da zero.' });
    }
  }

  const pick = (src: Source) => { setSource(src); input.current?.click(); };

  return (
    <div>
      <h1 className="max-w-3xl text-[clamp(2.4rem,5.4vw,4.4rem)] font-bold leading-[0.98] tracking-[-0.045em]">Da dove partiamo?</h1>
      <p className="mt-5 max-w-xl font-body text-lg leading-relaxed text-mute">Se hai già un CV lo importiamo noi: ritrovi tutto nei campi giusti e lo rifinisci nell’editor.</p>

      <input
        ref={input} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void handle(f, source); e.target.value = ''; }}
      />

      <AnimatePresence mode="wait">
        {phase.kind === 'idle' || phase.kind === 'error' ? (
          <motion.div key="choices" exit={{ opacity: 0, y: -12 }} className="mt-12 grid gap-5 md:grid-cols-[1.4fr_1fr]">
            <motion.button
              type="button"
              onClick={() => pick('file')}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) void handle(f, 'file'); }}
              whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }}
              className={cn('group relative flex min-h-[320px] flex-col justify-between overflow-hidden rounded-3xl p-8 text-left text-white transition-colors duration-300 md:row-span-2', drag ? 'bg-cobalt-deep' : 'bg-cobalt')}
            >
              <motion.span aria-hidden className="absolute -right-16 -top-16 size-64 rounded-full bg-white/10" animate={{ scale: drag ? 1.3 : 1 }} />
              <motion.span aria-hidden className="absolute -bottom-10 right-16 size-32 rotate-12 rounded-[2rem] bg-saffron" animate={{ rotate: drag ? 30 : 12, y: drag ? -10 : 0 }} />
              <span className="relative grid size-14 place-items-center rounded-2xl bg-white text-cobalt"><FileUp size={26} /></span>
              <span className="relative">
                <span className="block text-3xl font-bold tracking-[-0.03em]">Importa il tuo CV</span>
                <span className="mt-2 block max-w-sm font-body text-[16px] leading-relaxed text-white/75">Trascina qui un PDF o un file Word, oppure clicca per sceglierlo. Massimo 10 MB.</span>
              </span>
            </motion.button>

            <Tile icon={<Linkedin size={22} />} tone="bg-violet-soft text-violet-deep" title="Dal profilo LinkedIn" onClick={() => pick('linkedin')}>
              Dal tuo profilo: Altro, poi Salva in PDF. Carica qui quel file.
            </Tile>
            <Tile icon={<FilePlus2 size={22} />} tone="bg-teal-soft text-teal-deep" title="Parto da zero" onClick={() => onPick('blank', emptyResume('IT'))}>
              Ti guidiamo sezione per sezione, con esempi per il tuo ruolo.
            </Tile>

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
            <p className="mt-4 font-body text-[14px] text-mute">Di solito servono una decina di secondi.</p>
          </motion.div>
        ) : (
          <motion.div key="done" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-12 rounded-3xl bg-white p-8 shadow-card md:p-10">
            <div className="flex items-center gap-4">
              <span className="grid size-12 place-items-center rounded-2xl bg-teal text-white"><Check size={24} strokeWidth={3} /></span>
              <p className="text-2xl font-bold tracking-tight">Importazione completata</p>
            </div>
            <p className="mt-6 font-body text-[16px] text-ink-2">Abbiamo trovato:</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {phase.found.map((f, i) => (
                <motion.li key={f} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.15 + i * 0.08 }} className="rounded-full bg-teal-soft px-4 py-2 text-[14px] font-bold text-teal-deep">{f}</motion.li>
              ))}
            </ul>
            <p className="mt-6 font-body text-[14px] text-mute">Controlla sempre i campi nell’editor: l’importazione può sbagliare date o titoli.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" onClick={() => onPick(source, phase.data)}>Continua <ArrowRight size={17} /></Button>
              <Button size="lg" variant="ghost" onClick={() => setPhase({ kind: 'idle' })}>Carica un altro file</Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Tile({ icon, tone, title, children, onClick }: { icon: React.ReactNode; tone: string; title: string; children: React.ReactNode; onClick: () => void }) {
  return (
    <motion.button type="button" onClick={onClick} whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }} className="flex items-start gap-5 rounded-3xl bg-white p-7 text-left shadow-card ring-1 ring-black/5 transition-shadow hover:shadow-lift">
      <span className={cn('grid size-12 flex-none place-items-center rounded-2xl', tone)}>{icon}</span>
      <span>
        <span className="block text-xl font-bold tracking-[-0.02em]">{title}</span>
        <span className="mt-1.5 block font-body text-[15px] leading-relaxed text-mute">{children}</span>
      </span>
    </motion.button>
  );
}

/* ── Step 2: goal ───────────────────────────────────────────────────── */

function GoalStep({ draft, setDraft, level, setLevel, onBack, onNext }: {
  draft: Draft; setDraft: React.Dispatch<React.SetStateAction<Draft>>;
  level: (typeof LEVELS)[number] | null; setLevel: (l: (typeof LEVELS)[number]) => void;
  onBack: () => void; onNext: () => void;
}) {
  const p = draft.data.personal;
  const set = (k: 'firstName' | 'lastName' | 'title', v: string) =>
    setDraft((d) => ({ ...d, data: { ...d.data, personal: { ...d.data.personal, [k]: v } } }));
  const ok = p.title.trim().length > 1 && p.firstName.trim().length > 0;

  return (
    <div className="grid gap-14 lg:grid-cols-[1fr_0.8fr]">
      <div>
        <h1 className="text-[clamp(2.4rem,5.4vw,4.4rem)] font-bold leading-[0.98] tracking-[-0.045em]">Che lavoro stai cercando?</h1>
        <p className="mt-5 max-w-xl font-body text-lg leading-relaxed text-mute">Lo usiamo come titolo del CV e per suggerirti cosa scrivere in ogni sezione.</p>

        <form className="mt-12 space-y-6" onSubmit={(e) => { e.preventDefault(); if (ok) onNext(); }}>
          <BigField label="Ruolo che cerchi" value={p.title} onChange={(v) => set('title', v)} placeholder="Ad esempio: Responsabile amministrativo" autoFocus />
          <div className="flex flex-wrap gap-2">
            {ROLE_IDEAS.map((r) => (
              <button key={r} type="button" onClick={() => set('title', r)} className={cn('rounded-full px-3.5 py-1.5 text-[13px] font-bold transition-colors', p.title === r ? 'bg-ink text-white' : 'bg-white text-ink-2 ring-1 ring-line hover:ring-ink/30')}>{r}</button>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <BigField label="Nome" value={p.firstName} onChange={(v) => set('firstName', v)} autoComplete="given-name" />
            <BigField label="Cognome" value={p.lastName} onChange={(v) => set('lastName', v)} autoComplete="family-name" />
          </div>
          <fieldset>
            <legend className="mb-3 text-[13px] font-bold text-ink-2">Esperienza</legend>
            <LayoutGroup>
              <div className="flex flex-wrap gap-2">
                {LEVELS.map((l) => (
                  <button key={l} type="button" onClick={() => setLevel(l)} className={cn('relative rounded-full px-4 py-2.5 text-[14px] font-bold', level === l ? 'text-white' : 'bg-white text-ink-2 ring-1 ring-line')}>
                    {level === l && <motion.span layoutId="lvl" className="absolute inset-0 rounded-full bg-cobalt" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
                    <span className="relative">{l}</span>
                  </button>
                ))}
              </div>
            </LayoutGroup>
          </fieldset>
          <Nav onBack={onBack} next={<Button size="lg" type="submit" disabled={!ok}>Scegli il modello <ArrowRight size={17} /></Button>} />
        </form>
      </div>

      <div className="hidden lg:block">
        <div className="sticky top-28 rounded-3xl bg-white p-8 shadow-card">
          <p className="text-[13px] font-bold text-mute">Così apparirà l’intestazione</p>
          <motion.p layout className="mt-6 text-4xl font-bold leading-tight tracking-[-0.035em]">
            {`${p.firstName} ${p.lastName}`.trim() || 'Il tuo nome'}
          </motion.p>
          <motion.p layout className="mt-2 text-lg font-bold" style={{ color: ACCENT_HEX[draft.accent].main }}>{p.title || 'Il ruolo che cerchi'}</motion.p>
          <div className="mt-8 space-y-2.5">
            {[0.92, 0.78, 0.86, 0.6].map((w, i) => <div key={i} className="h-2.5 rounded-full bg-cloud" style={{ width: `${w * 100}%` }} />)}
          </div>
          {level && <p className="mt-8 rounded-2xl bg-saffron-soft px-4 py-3 font-body text-[14px] leading-relaxed text-ink-2">{TIPS[level]}</p>}
        </div>
      </div>
    </div>
  );
}

const TIPS: Record<(typeof LEVELS)[number], string> = {
  'Primo impiego': 'Metti in evidenza formazione, tirocini, progetti e volontariato. Una pagina basta e avanza.',
  'Da 1 a 5 anni': 'Apri con un profilo di due righe e porta in alto le esperienze con risultati misurabili.',
  'Oltre 5 anni': 'Concentrati sugli ultimi dieci anni: le esperienze più vecchie possono stare in una riga.',
  'Ruolo direttivo': 'Budget, persone gestite e risultati: i numeri contano più dei compiti. Due pagine vanno bene.',
};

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

function Nav({ onBack, next }: { onBack: () => void; next: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 pt-6">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-[15px] font-bold text-ink-2 hover:bg-white"><ArrowLeft size={17} /> Indietro</button>
      {next}
    </div>
  );
}

/* ── Step 3: template ───────────────────────────────────────────────── */

const isThin = (d: ResumeData) => d.experience.length === 0 && d.education.length === 0 && !d.summary;

function TemplateStep({ draft, setDraft, onBack, onFinish, creating, err, signedIn }: {
  draft: Draft; setDraft: React.Dispatch<React.SetStateAction<Draft>>; onBack: () => void; onFinish: () => void;
  creating: boolean; err: string | null; signedIn: boolean;
}) {
  const thin = isThin(draft.data);
  // With an empty CV the thumbnails would be blank pages: show the sample
  // content under the user's own name and role instead.
  const preview = useMemo<ResumeData>(() => {
    const p = draft.data.personal;
    if (!thin) return draft.data;
    return { ...SAMPLE, personal: { ...SAMPLE.personal, firstName: p.firstName || SAMPLE.personal.firstName, lastName: p.lastName || (p.firstName ? '' : SAMPLE.personal.lastName), title: p.title || SAMPLE.personal.title } };
  }, [draft.data, thin]);
  const selected = getTemplate(draft.template);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-[clamp(2.4rem,5.4vw,4.4rem)] font-bold leading-[0.98] tracking-[-0.045em]">Scegli il modello.</h1>
          <p className="mt-5 max-w-xl font-body text-lg leading-relaxed text-mute">
            {thin ? 'Le anteprime usano testi di esempio con il tuo nome.' : 'Le anteprime usano i dati del tuo CV.'} Puoi cambiare modello e colore anche dopo.
          </p>
        </div>
        <div className="flex gap-1.5 rounded-full bg-white p-1.5 shadow-card" role="radiogroup" aria-label="Colore">
          {ACCENTS.map((a) => (
            <button key={a} role="radio" aria-checked={draft.accent === a} aria-label={ACCENT_HEX[a].label} onClick={() => setDraft((d) => ({ ...d, accent: a }))} className="relative grid size-9 place-items-center">
              {draft.accent === a && <motion.span layoutId="wiz-accent" className="absolute inset-0 rounded-full ring-2 ring-ink" transition={{ type: 'spring', stiffness: 500, damping: 34 }} />}
              <span className="size-6 rounded-full" style={{ background: ACCENT_HEX[a].main }} />
            </button>
          ))}
        </div>
      </div>

      <ul className="mt-12 grid grid-cols-2 gap-x-5 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
        {TEMPLATES.map((t, i) => {
          const on = t.id === draft.template;
          return (
            <motion.li key={t.id} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: Math.min(i, 8) * 0.04 }}>
              <button type="button" onClick={() => setDraft((d) => ({ ...d, template: t.id }))} className="group block w-full text-left" aria-pressed={on}>
                <div className={cn('relative rounded-2xl p-2.5 transition-[background-color,box-shadow] duration-300', on ? 'bg-white shadow-lift' : 'hover:bg-white/70')}>
                  {on && <motion.span layoutId="wiz-tpl" className="absolute inset-0 rounded-2xl ring-[3px]" style={{ ['--tw-ring-color' as string]: ACCENT_HEX[draft.accent].main }} transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <div className="shadow-paper transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:-translate-y-1">
                    <TemplateThumb id={t.id} accent={draft.accent} data={preview} />
                  </div>
                  {on && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute right-4 top-4 grid size-8 place-items-center rounded-full text-white shadow-lift" style={{ background: ACCENT_HEX[draft.accent].main }}>
                      <Check size={16} strokeWidth={3} />
                    </motion.span>
                  )}
                </div>
                <p className="mt-3 px-1 text-[15px] font-bold">{t.name}</p>
              </button>
            </motion.li>
          );
        })}
      </ul>

      {typeof document !== 'undefined' && createPortal(<div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-[15px] font-bold text-ink-2 hover:bg-cloud"><ArrowLeft size={17} /> Indietro</button>
          <div className="flex items-center gap-4">
            {err && <p role="alert" className="text-[14px] font-medium text-coral-deep">{err}</p>}
            <p className="hidden text-[14px] text-mute sm:block"><span className="font-bold text-ink">{selected.name}</span>, {ACCENT_HEX[draft.accent].label.toLowerCase()}</p>
            <Button size="lg" onClick={onFinish} disabled={creating}>
              {creating ? <Loader2 size={18} className="animate-spin" /> : signedIn ? 'Apri l’editor' : 'Salva e continua'}
              {!creating && <ArrowRight size={17} />}
            </Button>
          </div>
        </div>
      </div>, document.body)}
    </div>
  );
}
