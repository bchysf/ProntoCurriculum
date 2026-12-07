'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, FileText, Loader2, Mail, PenLine, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Area, Field } from '@/components/editor/fields';
import { Segmented } from '@/components/editor/DesignPanel';
import type { ResumeData } from '@/lib/resume/schema';
import { api } from '@/lib/client/api';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;

export type LetterItem = { id: string; company: string; role: string; updatedAt: string; excerpt: string };
export type ResumeOption = {
  id: string; title: string; kind: 'base' | 'tailored'; jobTitle: string | null; jobCompany: string | null; updatedAt: string; data: ResumeData;
};

type Tone = 'human' | 'formal' | 'enthusiastic' | 'concise' | 'executive';
const TONES: { id: Tone; label: string; hint: string }[] = [
  { id: 'human', label: 'Naturale', hint: 'Frasi brevi e dirette, come scriveresti a una persona.' },
  { id: 'formal', label: 'Formale', hint: 'Registro istituzionale, adatto a enti, banche e studi.' },
  { id: 'enthusiastic', label: 'Motivato', hint: 'Energico e orientato alla crescita, senza superlativi.' },
  { id: 'concise', label: 'Sintetico', hint: 'Poche righe, solo i risultati che contano.' },
  { id: 'executive', label: 'Direttivo', hint: 'Visione e impatto sul business, per ruoli di responsabilità.' },
];

const STEPS = ['Leggo il tuo CV', 'Leggo l’annuncio', 'Scrivo la lettera', 'Controllo date e numeri', 'Salvo la bozza'];

type LetterAi = { recipient: string; opening: string; body: string[]; closing: string; signOff: string; fitScore: number; fitNote: string };

export const when = (iso: string) => {
  const d = new Date(iso), diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return 'adesso';
  if (diff < 3600) return `${Math.floor(diff / 60)} min fa`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} ore fa`;
  if (diff < 172800) return 'ieri';
  return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
};

export function CoverLetters({ letters, resumes }: { letters: LetterItem[]; resumes: ResumeOption[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="text-[clamp(2.2rem,4.4vw,3.4rem)] font-bold leading-[1] tracking-[-0.04em]">
            Lettere di presentazione
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mt-3 max-w-xl font-body text-[16px] text-mute">
            Scegli un CV, indica azienda e ruolo: ottieni una bozza basata sulle tue esperienze reali, da rifinire e copiare.
          </motion.p>
        </div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.6, ease: EASE }}>
          <Button onClick={() => setOpen(true)} size="lg"><Plus size={17} /> Nuova lettera</Button>
        </motion.div>
      </div>

      {letters.length === 0 ? (
        <Empty onNew={() => setOpen(true)} />
      ) : (
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {letters.map((l, i) => (
            <motion.li key={l.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.15 + Math.min(i, 9) * 0.05 }}>
              <Link href={`/area-personale/lettere/${l.id}`} className="group flex h-full flex-col rounded-3xl bg-white p-6 shadow-card transition-[box-shadow,transform] duration-500 ease-[var(--ease-out-expo)] hover:-translate-y-1 hover:shadow-lift">
                <span className="grid size-11 place-items-center rounded-xl bg-violet-soft text-violet-deep"><Mail size={19} /></span>
                <p className="mt-5 truncate text-[17px] font-bold tracking-[-0.01em]">{l.company || 'Azienda non indicata'}</p>
                <p className="truncate text-[14px] font-medium text-ink-2">{l.role || 'Ruolo non indicato'}</p>
                {l.excerpt && <p className="mt-3 line-clamp-3 font-body text-[13.5px] leading-relaxed text-mute">{l.excerpt}</p>}
                <div className="mt-auto flex items-center justify-between pt-5 text-[12.5px] text-mute">
                  <span>Modificata {when(l.updatedAt)}</span>
                  <span className="inline-flex items-center gap-1 font-bold text-ink opacity-0 transition-opacity duration-300 group-hover:opacity-100"><PenLine size={13} /> Apri</span>
                </div>
              </Link>
            </motion.li>
          ))}
        </ul>
      )}

      <AnimatePresence>{open && <NewLetter resumes={resumes} onClose={() => setOpen(false)} />}</AnimatePresence>
    </div>
  );
}

function Empty({ onNew }: { onNew: () => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.7, ease: EASE }} className="mt-10 overflow-hidden rounded-3xl bg-ink p-8 text-white sm:p-12">
      <div className="grid items-center gap-10 md:grid-cols-[1fr_auto]">
        <div className="max-w-md">
          <p className="text-3xl font-bold leading-tight tracking-[-0.03em]">La tua prima lettera parte dal CV.</p>
          <p className="mt-3 font-body text-[15px] leading-relaxed text-white/65">Usiamo solo esperienze e risultati che hai già scritto: niente numeri inventati. Tu rifinisci il testo e lo copi nella candidatura.</p>
          <button type="button" onClick={onNew} className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[14px] font-bold text-ink transition-colors hover:bg-saffron">Scrivi la lettera <ArrowRight size={16} /></button>
        </div>
        <div aria-hidden className="relative hidden h-48 w-56 md:block">
          {[0, 1, 2].map((k) => (
            <motion.div key={k} className="absolute inset-x-6 top-0 h-48 rounded-lg bg-white p-4 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.6)]" style={{ zIndex: 3 - k }} initial={{ y: 40, rotate: 0, opacity: 0 }} animate={{ y: k * -6, rotate: [-3, 5, -9][k], opacity: 1 }} transition={{ duration: 1, ease: EASE, delay: 0.4 + k * 0.1 }}>
              <div className="h-2 w-16 rounded bg-ink/80" />
              <div className="mt-1.5 h-1.5 w-24 rounded bg-ink/15" />
              {Array.from({ length: 7 }).map((_, j) => <div key={j} className="mt-2 h-1.5 rounded bg-ink/10" style={{ width: `${92 - ((j * 13) % 30)}%` }} />)}
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

function NewLetter({ resumes, onClose }: { resumes: ResumeOption[]; onClose: () => void }) {
  const router = useRouter();
  const [resumeId, setResumeId] = useState(resumes[0]?.id ?? '');
  const picked = resumes.find((r) => r.id === resumeId);
  const [company, setCompany] = useState(picked?.jobCompany ?? '');
  const [role, setRole] = useState(picked?.jobTitle ?? '');
  const [ad, setAd] = useState('');
  const [tone, setTone] = useState<Tone>('human');
  const [phase, setPhase] = useState<'form' | 'busy'>('form');
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && phase === 'form') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, onClose]);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (phase !== 'busy') return;
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 2)), 2600);
    return () => clearInterval(t);
  }, [phase]);

  const pick = (id: string) => {
    setResumeId(id);
    const r = resumes.find((x) => x.id === id);
    if (r?.jobCompany && !company) setCompany(r.jobCompany);
    if (r?.jobTitle && !role) setRole(r.jobTitle);
  };

  const canGenerate = Boolean(picked) && role.trim().length >= 2;

  async function generate() {
    if (!picked) return;
    setError(''); setStep(0); setPhase('busy');
    abort.current = new AbortController();
    try {
      const out = await api<LetterAi>('/api/ai/cover-letter', {
        method: 'POST', signal: abort.current.signal,
        json: { resume: picked.data, jobTitle: role.trim(), companyName: company.trim(), jobDescription: ad.trim(), tone },
      });
      setStep(STEPS.length - 1);
      const saved = await api<{ id: string }>('/api/cover-letters', {
        method: 'POST',
        json: {
          company: company.trim(), role: role.trim(), tone, lang: picked.data.lang ?? 'IT', resumeId: picked.id,
          content: { recipient: out.recipient, opening: out.opening, body: out.body, closing: out.closing, signOff: out.signOff },
        },
      });
      router.push(`/area-personale/lettere/${saved.id}`);
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      setError(e instanceof Error ? e.message : 'Non è stato possibile scrivere la lettera.');
      setPhase('form');
    }
  }

  async function blank() {
    setError(''); setPhase('busy'); setStep(STEPS.length - 1);
    try {
      const saved = await api<{ id: string }>('/api/cover-letters', {
        method: 'POST',
        json: {
          company: company.trim(), role: role.trim(), tone, resumeId: picked?.id ?? null,
          content: { recipient: company.trim() ? `Gentile team di ${company.trim()},` : 'Gentile Responsabile della selezione,', opening: '', body: [''], closing: '', signOff: 'Cordiali saluti,' },
        },
      });
      router.push(`/area-personale/lettere/${saved.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Non è stato possibile creare la lettera.');
      setPhase('form');
    }
  }

  return (
    <motion.div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-4 backdrop-blur-sm sm:p-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => { if (e.target === e.currentTarget && phase === 'form') onClose(); }}>
      <motion.div role="dialog" aria-modal="true" aria-labelledby="new-letter-title" className="relative w-full max-w-2xl rounded-3xl bg-white p-6 shadow-lift sm:p-8" initial={{ opacity: 0, y: 30, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.98 }} transition={{ duration: 0.5, ease: EASE }}>
        {phase === 'form' && (
          <button type="button" onClick={onClose} className="absolute right-4 top-4 grid size-9 place-items-center rounded-full text-mute hover:bg-cloud hover:text-ink" aria-label="Chiudi"><X size={18} /></button>
        )}
        <h2 id="new-letter-title" className="text-2xl font-bold tracking-[-0.03em]">Nuova lettera</h2>

        <AnimatePresence mode="wait" initial={false}>
          {phase === 'busy' ? (
            <motion.div key="busy" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="py-8">
              <Progress steps={STEPS} step={step} />
              <button type="button" onClick={() => { abort.current?.abort(); setPhase('form'); }} className="mt-8 text-[13.5px] font-bold text-mute hover:text-ink">Annulla</button>
            </motion.div>
          ) : (
            <motion.div key="form" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-6 space-y-6">
              <div>
                <span className="mb-2 block text-[12.5px] font-bold text-ink-2">Parti da questo CV</span>
                {resumes.length === 0 ? (
                  <div className="rounded-2xl bg-saffron-soft p-4 text-[14px] text-ink-2">
                    Non hai ancora un CV. <Link href="/crea-cv" className="font-bold text-ink underline underline-offset-2">Creane uno</Link> oppure scrivi la lettera da zero.
                  </div>
                ) : (
                  <div className="grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                    {resumes.map((r) => (
                      <button key={r.id} type="button" onClick={() => pick(r.id)} aria-pressed={r.id === resumeId} className={cn('flex items-center gap-3 rounded-2xl border p-3 text-left transition-[border-color,background-color]', r.id === resumeId ? 'border-cobalt bg-cobalt-soft/60' : 'border-line hover:border-ink/25')}>
                        <span className={cn('grid size-9 flex-none place-items-center rounded-lg', r.id === resumeId ? 'bg-cobalt text-white' : 'bg-cloud text-mute')}>
                          {r.id === resumeId ? <Check size={16} /> : <FileText size={16} />}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[14px] font-bold">{r.title}</span>
                          <span className="block truncate text-[12px] text-mute">{r.kind === 'tailored' && r.jobCompany ? `Adattato per ${r.jobCompany}` : `Modificato ${when(r.updatedAt)}`}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Azienda" value={company} onChange={setCompany} placeholder="Es. Lavazza" maxLength={150} />
                <Field label="Ruolo" value={role} onChange={setRole} placeholder="Es. Product manager" maxLength={150} />
              </div>
              <Area label="Testo dell’annuncio (facoltativo)" value={ad} onChange={setAd} minRows={4} maxLength={20000} placeholder="Incolla qui l’annuncio: la lettera riprenderà i requisiti che corrispondono alle tue esperienze." />
              <div>
                <span className="mb-2 block text-[12.5px] font-bold text-ink-2">Tono</span>
                <div className="overflow-x-auto"><div className="min-w-[30rem]"><Segmented value={tone} options={TONES} onChange={setTone} /></div></div>
                <p className="mt-2 text-[12.5px] text-mute">{TONES.find((t) => t.id === tone)?.hint}</p>
              </div>
              <AnimatePresence>
                {error && <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="rounded-xl bg-coral-soft px-4 py-3 text-[13.5px] font-medium text-coral-deep">{error}</motion.p>}
              </AnimatePresence>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                <button type="button" onClick={blank} className="text-[13.5px] font-bold text-mute hover:text-ink">Scrivi da zero</button>
                <Button onClick={generate} disabled={!canGenerate}>Scrivi la bozza <ArrowRight size={16} /></Button>
              </div>
              {!canGenerate && resumes.length > 0 && <p className="-mt-3 text-right text-[12px] text-mute">Indica almeno il ruolo.</p>}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

/** Vertical list of labels; the current one spins, past ones are ticked. */
export function Progress({ steps, step }: { steps: string[]; step: number }) {
  return (
    <ol className="space-y-3" aria-live="polite">
      {steps.map((s, i) => (
        <motion.li key={s} initial={{ opacity: 0, x: -8 }} animate={{ opacity: i <= step ? 1 : 0.35, x: 0 }} transition={{ delay: i * 0.05, duration: 0.4, ease: EASE }} className="flex items-center gap-3 text-[15px] font-bold">
          <span className={cn('grid size-7 place-items-center rounded-full transition-colors duration-300', i < step ? 'bg-teal text-white' : i === step ? 'bg-cobalt-soft text-cobalt' : 'bg-cloud text-mute')}>
            {i < step ? <Check size={14} /> : i === step ? <Loader2 size={14} className="animate-spin" /> : <span className="size-1.5 rounded-full bg-current" />}
          </span>
          <span className={i === step ? 'text-ink' : i < step ? 'text-ink-2' : 'text-mute'}>{s}</span>
        </motion.li>
      ))}
    </ol>
  );
}
