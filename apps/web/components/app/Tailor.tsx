'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, FileText, Link2, Loader2, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Area, Field } from '@/components/editor/fields';
import { Segmented } from '@/components/editor/DesignPanel';
import { ScaledDocument } from '@/components/cv/ScaledDocument';
import { Progress, when } from '@/components/app/CoverLetters';
import type { Design, ResumeData } from '@/lib/resume/schema';
import { api } from '@/lib/client/api';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;
const MIN_AD = 50;

export type TailorResume = {
  id: string; title: string; kind: 'base' | 'tailored'; jobCompany: string | null; updatedAt: string; data: ResumeData; design: Design;
};
type Result = { resume: ResumeData; matchScore: number; missingKeywords: string[]; changes: string[] };

const STEPS = ['Leggo l’annuncio', 'Individuo requisiti e parole chiave', 'Confronto con le tue esperienze', 'Riordino e riscrivo i punti elenco', 'Calcolo la corrispondenza'];

export function Tailor({ resumes, preselect }: { resumes: TailorResume[]; preselect: string }) {
  const router = useRouter();
  const [cvId, setCvId] = useState(preselect);
  const base = resumes.find((r) => r.id === cvId);
  const [mode, setMode] = useState<'text' | 'url'>('text');
  const [ad, setAd] = useState('');
  const [url, setUrl] = useState('');
  const [fetching, setFetching] = useState(false);
  const [jobTitle, setJobTitle] = useState('');
  const [jobCompany, setJobCompany] = useState('');
  const [phase, setPhase] = useState<'input' | 'busy' | 'result'>('input');
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (phase !== 'busy') return;
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 3200);
    return () => clearInterval(t);
  }, [phase]);

  async function fetchAd() {
    setError(''); setFetching(true);
    try {
      const out = await api<{ text: string; url: string }>('/api/ai/fetch-job', { method: 'POST', json: { url: url.trim() } });
      setAd(out.text);
      setMode('text');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Non è stato possibile leggere la pagina.');
    } finally {
      setFetching(false);
    }
  }

  async function analyse() {
    if (!base) return;
    setError(''); setStep(0); setPhase('busy');
    abort.current = new AbortController();
    try {
      const out = await api<Result>('/api/ai/tailor', {
        method: 'POST', signal: abort.current.signal,
        json: { resume: base.data, jobDescription: ad.trim(), uiLang: 'IT' },
      });
      setResult(out);
      setPhase('result');
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      setError(e instanceof Error ? e.message : 'Analisi non riuscita. Riprova.');
      setPhase('input');
    }
  }

  async function create() {
    if (!base || !result) return;
    setCreating(true); setError('');
    try {
      const { id } = await api<{ id: string }>('/api/resumes', {
        method: 'POST',
        json: {
          kind: 'tailored', parentId: base.id,
          jobTitle: jobTitle.trim() || null, jobCompany: jobCompany.trim() || null, jobDescription: ad.trim(),
          matchScore: Math.round(result.matchScore), data: result.resume, design: base.design,
          ...(jobTitle.trim() || jobCompany.trim() ? {} : { title: `${base.title} (adattato)`.slice(0, 160) }),
        },
      });
      router.push(`/editor/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Non è stato possibile creare il CV.');
      setCreating(false);
    }
  }

  const stage = phase === 'input' ? 0 : phase === 'busy' ? 1 : 2;

  return (
    <div className="mx-auto max-w-6xl">
      <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="text-[clamp(2.2rem,4.4vw,3.4rem)] font-bold leading-[1] tracking-[-0.04em]">
        Adatta il CV a un annuncio
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mt-3 max-w-2xl font-body text-[16px] text-mute">
        Incolla l’annuncio: confrontiamo i requisiti con il tuo CV, ti mostriamo cosa corrisponde e cosa manca, e prepariamo una copia riordinata. Il CV originale resta com’è.
      </motion.p>

      <Stepper stage={stage} />

      {resumes.length === 0 ? (
        <div className="mt-8 rounded-3xl bg-white p-8 shadow-card">
          <p className="text-xl font-bold tracking-[-0.02em]">Prima serve un CV.</p>
          <p className="mt-2 font-body text-[15px] text-mute">Crea o importa il tuo curriculum, poi torna qui per adattarlo agli annunci.</p>
          <Link href="/crea-cv" className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-[14px] font-bold text-white hover:bg-ink-2">Crea il CV <ArrowRight size={16} /></Link>
        </div>
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          {phase === 'input' && (
            <motion.div key="input" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.5, ease: EASE }} className="mt-8 grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
              <div className="rounded-3xl bg-white p-5 shadow-card">
                <span className="mb-3 block text-[12.5px] font-bold text-ink-2">CV di partenza</span>
                {base && (
                  <motion.div key={base.id} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, ease: EASE }} className="overflow-hidden rounded-[6px] ring-1 ring-black/5" style={{ aspectRatio: '794 / 1123' }}>
                    <ScaledDocument data={base.data} design={base.design} firstPageOnly />
                  </motion.div>
                )}
                <div className="mt-4 max-h-60 space-y-1.5 overflow-y-auto pr-1">
                  {resumes.map((r) => (
                    <button key={r.id} type="button" onClick={() => setCvId(r.id)} aria-pressed={r.id === cvId} className={cn('flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-[border-color,background-color]', r.id === cvId ? 'border-cobalt bg-cobalt-soft/60' : 'border-transparent hover:bg-cloud')}>
                      <span className={cn('grid size-7 flex-none place-items-center rounded-lg', r.id === cvId ? 'bg-cobalt text-white' : 'bg-cloud text-mute')}>{r.id === cvId ? <Check size={14} /> : <FileText size={14} />}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-bold">{r.title}</span>
                        <span className="block truncate text-[12px] text-mute">{r.kind === 'tailored' && r.jobCompany ? `Adattato per ${r.jobCompany}` : `Modificato ${when(r.updatedAt)}`}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-5 rounded-3xl bg-white p-6 shadow-card sm:p-7">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Ruolo" value={jobTitle} onChange={setJobTitle} placeholder="Es. Data analyst" maxLength={200} />
                  <Field label="Azienda" value={jobCompany} onChange={setJobCompany} placeholder="Es. Intesa Sanpaolo" maxLength={200} />
                </div>
                <div className="max-w-sm">
                  <Segmented value={mode} onChange={setMode} options={[{ id: 'text', label: 'Incolla il testo' }, { id: 'url', label: 'Da un link' }]} />
                </div>
                <AnimatePresence mode="wait" initial={false}>
                  {mode === 'url' ? (
                    <motion.div key="url" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-wrap items-end gap-3">
                      <Field label="Link all’annuncio" value={url} onChange={setUrl} placeholder="https://..." type="url" inputMode="url" className="min-w-0 flex-1" onKeyDown={(e) => { if (e.key === 'Enter' && url.trim()) fetchAd(); }} />
                      <Button variant="ink" onClick={fetchAd} disabled={!url.trim() || fetching}>{fetching ? <Loader2 size={15} className="animate-spin" /> : <Link2 size={15} />} Recupera il testo</Button>
                      <p className="w-full text-[12.5px] text-mute">Alcuni siti bloccano la lettura automatica: in quel caso copia e incolla il testo.</p>
                    </motion.div>
                  ) : (
                    <motion.div key="text" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                      <Area label="Testo dell’annuncio" value={ad} onChange={setAd} minRows={10} maxLength={20000} placeholder="Incolla descrizione, requisiti e competenze richieste." hint={ad.trim().length < MIN_AD ? `Servono almeno ${MIN_AD} caratteri (${ad.trim().length}).` : `${ad.trim().length.toLocaleString('it-IT')} caratteri`} />
                    </motion.div>
                  )}
                </AnimatePresence>
                <ErrorBox msg={error} />
                <div className="flex justify-end border-t border-line pt-5">
                  <Button onClick={analyse} disabled={!base || ad.trim().length < MIN_AD} size="lg">Analizza l’annuncio <ArrowRight size={16} /></Button>
                </div>
              </div>
            </motion.div>
          )}

          {phase === 'busy' && (
            <motion.div key="busy" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.5, ease: EASE }} className="mt-8 grid items-center gap-10 rounded-3xl bg-white p-8 shadow-card sm:p-10 md:grid-cols-[auto_1fr]">
              <Scanner />
              <div>
                <p className="text-xl font-bold tracking-[-0.02em]">Sto confrontando “{base?.title}” con l’annuncio</p>
                <p className="mt-1 font-body text-[14px] text-mute">Di solito ci vogliono 20-40 secondi.</p>
                <div className="mt-6"><Progress steps={STEPS} step={step} /></div>
                <button type="button" onClick={() => { abort.current?.abort(); setPhase('input'); }} className="mt-7 text-[13.5px] font-bold text-mute hover:text-ink">Annulla</button>
              </div>
            </motion.div>
          )}

          {phase === 'result' && result && base && (
            <ResultView key="result" base={base} ad={ad} result={result} creating={creating} error={error} onBack={() => { setPhase('input'); setError(''); }} onCreate={create} />
          )}
        </AnimatePresence>
      )}
    </div>
  );
}

function Stepper({ stage }: { stage: number }) {
  const labels = ['Annuncio', 'Analisi', 'CV adattato'];
  return (
    <ol className="mt-8 flex flex-wrap items-center gap-2">
      {labels.map((l, i) => (
        <li key={l} className="flex items-center gap-2">
          <span className={cn('inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-bold transition-colors duration-500', i === stage ? 'bg-ink text-white' : i < stage ? 'bg-teal-soft text-teal-deep' : 'bg-white text-mute')}>
            <span className="tabular-nums">{i < stage ? <Check size={13} /> : i + 1}</span> {l}
          </span>
          {i < labels.length - 1 && <span className="h-px w-6 bg-line" />}
        </li>
      ))}
    </ol>
  );
}

/** A sheet with a band sweeping over it while the analysis runs. */
function Scanner() {
  const reduce = useReducedMotion();
  return (
    <div aria-hidden className="relative mx-auto h-52 w-40 overflow-hidden rounded-lg bg-white shadow-paper ring-1 ring-black/5">
      <div className="p-4">
        <div className="h-2.5 w-20 rounded bg-ink/80" />
        <div className="mt-2 h-1.5 w-14 rounded bg-cobalt/60" />
        {Array.from({ length: 11 }).map((_, j) => <div key={j} className={cn('mt-2.5 h-1.5 rounded', j % 4 === 0 ? 'bg-coral/50' : 'bg-ink/10')} style={{ width: `${94 - ((j * 17) % 36)}%` }} />)}
      </div>
      {!reduce && (
        <motion.div className="absolute inset-x-0 h-12 bg-gradient-to-b from-transparent via-cobalt/15 to-transparent" initial={{ top: '-20%' }} animate={{ top: ['-20%', '100%'] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }} />
      )}
    </div>
  );
}

function ErrorBox({ msg }: { msg: string }) {
  return (
    <AnimatePresence>
      {msg && <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="rounded-xl bg-coral-soft px-4 py-3 text-[13.5px] font-medium text-coral-deep">{msg}</motion.p>}
    </AnimatePresence>
  );
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function ResultView({ base, ad, result, creating, error, onBack, onCreate }: {
  base: TailorResume; ad: string; result: Result; creating: boolean; error: string; onBack: () => void; onCreate: () => void;
}) {
  // The API reports what is missing; what matches is the CV's own skills
  // that the ad also mentions.
  const found = useMemo(() => {
    const hay = norm(ad);
    const missing = new Set(result.missingKeywords.map(norm));
    const all = [...result.resume.skillGroups.flatMap((g) => g.skills), ...result.resume.skills, ...base.data.skills];
    const seen = new Set<string>();
    return all.filter((s) => {
      const k = norm(s.trim());
      if (k.length < 2 || seen.has(k) || missing.has(k)) return false;
      seen.add(k);
      return new RegExp(`(^|[^\\p{L}\\p{N}])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'u').test(hay);
    }).slice(0, 16);
  }, [ad, result, base.data.skills]);

  const score = Math.round(result.matchScore);
  const verdict = score >= 75 ? 'Profilo molto in linea con l’annuncio.' : score >= 50 ? 'Buona base: vale la pena candidarsi, curando i punti mancanti.' : 'Corrispondenza bassa: valuta se l’annuncio fa per te o cosa puoi aggiungere.';
  const summaryChanged = result.resume.summary.trim() && result.resume.summary.trim() !== base.data.summary.trim();

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.5, ease: EASE }} className="mt-8 space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="flex flex-col items-center justify-center rounded-3xl bg-white p-8 text-center shadow-card">
          <ScoreRing value={score} />
          <p className="mt-5 text-[17px] font-bold tracking-[-0.01em]">Corrispondenza con l’annuncio</p>
          <p className="mt-1 max-w-xs font-body text-[14px] text-mute">{verdict}</p>
        </div>
        <div className="space-y-6 rounded-3xl bg-white p-6 shadow-card sm:p-7">
          <KeywordGroup title="Già presenti nel tuo CV" items={found} tone="teal" empty="Nessuna competenza del CV compare testualmente nell’annuncio." />
          <KeywordGroup title="Richieste ma non presenti" items={result.missingKeywords} tone="coral" empty="L’annuncio non chiede nulla che manchi nel CV." />
          {result.missingKeywords.length > 0 && (
            <p className="rounded-xl bg-saffron-soft px-4 py-3 text-[13px] leading-relaxed text-ink-2">Le parole mancanti non vengono aggiunte in automatico. Inseriscile nell’editor solo se corrispondono a cose che sai fare davvero.</p>
          )}
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="rounded-3xl bg-white p-6 shadow-card sm:p-7">
          <h2 className="text-xl font-bold tracking-[-0.02em]">Cosa cambia nella copia</h2>
          {result.changes.length ? (
            <ol className="mt-5 space-y-3">
              {result.changes.map((c, i) => (
                <motion.li key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.08, duration: 0.5, ease: EASE }} className="flex gap-3">
                  <span className="grid size-6 flex-none place-items-center rounded-full bg-cobalt-soft text-[12px] font-black text-cobalt-deep">{i + 1}</span>
                  <span className="font-body text-[14.5px] leading-relaxed text-ink-2">{c}</span>
                </motion.li>
              ))}
            </ol>
          ) : <p className="mt-3 font-body text-[14px] text-mute">Il CV è già allineato: la copia mantiene i contenuti attuali.</p>}

          {summaryChanged && (
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-cloud p-4">
                <p className="flex items-center gap-1.5 text-[12px] font-bold text-mute"><Minus size={13} /> Profilo attuale</p>
                <p className="mt-2 line-clamp-[8] font-body text-[13.5px] leading-relaxed text-mute">{base.data.summary || 'Vuoto'}</p>
              </div>
              <div className="rounded-2xl bg-teal-soft/70 p-4">
                <p className="flex items-center gap-1.5 text-[12px] font-bold text-teal-deep"><Plus size={13} /> Profilo adattato</p>
                <p className="mt-2 line-clamp-[8] font-body text-[13.5px] leading-relaxed text-ink">{result.resume.summary}</p>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-3xl bg-white p-5 shadow-card lg:sticky lg:top-6">
          <div className="overflow-hidden rounded-[6px] ring-1 ring-black/5" style={{ aspectRatio: '794 / 1123' }}>
            <ScaledDocument data={result.resume} design={base.design} firstPageOnly />
          </div>
          <p className="mt-3 text-center text-[12.5px] text-mute">Anteprima della copia, con lo stesso modello di “{base.title}”</p>
        </div>
      </div>

      <ErrorBox msg={error} />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-ink p-5 text-white sm:p-6">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-white/70 hover:text-white"><ArrowLeft size={15} /> Modifica l’annuncio</button>
        <div className="flex items-center gap-4">
          <p className="hidden text-[13.5px] text-white/60 sm:block">Viene creata una copia: il CV originale non cambia.</p>
          <button type="button" onClick={onCreate} disabled={creating} className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[14.5px] font-bold text-ink transition-colors hover:bg-saffron disabled:opacity-60">
            {creating ? <Loader2 size={16} className="animate-spin" /> : null} Crea CV adattato <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

function ScoreRing({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const shown = useTransform(mv, (v) => Math.round(v));
  const offset = useTransform(mv, (v) => 100 - v);
  useEffect(() => {
    const c = animate(mv, value, { duration: reduce ? 0 : 1.6, ease: EASE, delay: reduce ? 0 : 0.2 });
    return () => c.stop();
  }, [mv, value, reduce]);
  const tone = value >= 75 ? 'var(--color-teal)' : value >= 50 ? 'var(--color-saffron)' : 'var(--color-coral)';
  return (
    <span className="relative grid size-44 place-items-center" role="img" aria-label={`Corrispondenza ${value} su 100`}>
      <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90">
        <circle cx="20" cy="20" r="17" fill="none" stroke="var(--color-cloud)" strokeWidth="3" />
        <motion.circle cx="20" cy="20" r="17" fill="none" stroke={tone} strokeWidth="3" strokeLinecap="round" pathLength={100} strokeDasharray="100 100" style={{ strokeDashoffset: offset }} />
      </svg>
      <span className="flex items-baseline">
        <motion.span className="text-5xl font-black tabular-nums tracking-[-0.04em]">{shown}</motion.span>
        <span className="text-xl font-bold text-mute">%</span>
      </span>
    </span>
  );
}

function KeywordGroup({ title, items, tone, empty }: { title: string; items: string[]; tone: 'teal' | 'coral'; empty: string }) {
  return (
    <div>
      <p className="flex items-center gap-2 text-[14px] font-bold">
        <span className={cn('size-2 rounded-full', tone === 'teal' ? 'bg-teal' : 'bg-coral')} />
        {title} <span className="font-medium text-mute">{items.length}</span>
      </p>
      {items.length ? (
        <motion.ul initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.035, delayChildren: 0.4 } } }} className="mt-3 flex flex-wrap gap-1.5">
          {items.map((k) => (
            <motion.li key={k} variants={{ h: { opacity: 0, scale: 0.7 }, s: { opacity: 1, scale: 1, transition: { duration: 0.35, ease: EASE } } }} className={cn('inline-flex items-center gap-1 rounded-full py-1 pl-2 pr-3 text-[13px] font-bold', tone === 'teal' ? 'bg-teal-soft text-teal-deep' : 'bg-coral-soft text-coral-deep')}>
              {tone === 'teal' ? <Check size={13} /> : <Minus size={13} />}{k}
            </motion.li>
          ))}
        </motion.ul>
      ) : <p className="mt-2 font-body text-[13.5px] text-mute">{empty}</p>}
    </div>
  );
}
