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
import { CV_DEFAULTS } from '@/lib/i18n';
import { useHref, useLocale, useT } from '@/lib/i18n/client';
import { cn } from '@/lib/cn';
import { letterCopy, letterLocale, lettersMessages, when } from './letterMessages';

const EASE = [0.16, 1, 0.3, 1] as const;

export type LetterItem = { id: string; company: string; role: string; updatedAt: string; excerpt: string };
export type ResumeOption = {
  id: string; title: string; kind: 'base' | 'tailored'; jobTitle: string | null; jobCompany: string | null; updatedAt: string; data: ResumeData;
};

type Tone = 'human' | 'formal' | 'enthusiastic' | 'concise' | 'executive';
const TONE_IDS: Tone[] = ['human', 'formal', 'enthusiastic', 'concise', 'executive'];
const STEP_COUNT = lettersMessages.it.steps.length;

type LetterAi = { recipient: string; opening: string; body: string[]; closing: string; signOff: string; fitScore: number; fitNote: string };

export function CoverLetters({ letters, resumes }: { letters: LetterItem[]; resumes: ResumeOption[] }) {
  const m = useT(lettersMessages);
  const locale = useLocale();
  const to = useHref();
  const [open, setOpen] = useState(false);
  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="text-[clamp(2.2rem,4.4vw,3.4rem)] font-bold leading-[1] tracking-[-0.04em]">
            {m.title}
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mt-3 max-w-xl font-body text-[16px] text-mute">
            {m.intro}
          </motion.p>
        </div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.6, ease: EASE }}>
          <Button onClick={() => setOpen(true)} size="lg"><Plus size={17} /> {m.newLetter}</Button>
        </motion.div>
      </div>

      {letters.length === 0 ? (
        <Empty onNew={() => setOpen(true)} />
      ) : (
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {letters.map((l, i) => (
            <motion.li key={l.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.15 + Math.min(i, 9) * 0.05 }}>
              <Link href={to('letters', l.id)} className="group relative flex h-full flex-col overflow-hidden rounded-3xl bg-white p-6 shadow-card transition-[box-shadow,transform] duration-500 ease-[var(--ease-out-expo)] hover:-translate-y-1 hover:shadow-lift">
                <span aria-hidden className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-violet transition-transform duration-500 ease-out group-hover:scale-x-100" />
                <Mail size={20} className="text-violet" />
                <p className="mt-5 truncate text-[17px] font-bold tracking-[-0.01em]">{l.company || m.noCompany}</p>
                <p className="truncate text-[14px] font-medium text-ink-2">{l.role || m.noRole}</p>
                {l.excerpt && <p className="mt-3 line-clamp-3 font-body text-[13.5px] leading-relaxed text-mute">{l.excerpt}</p>}
                <div className="mt-auto flex items-center justify-between pt-5 text-[12.5px] text-mute">
                  <span>{m.edited(when(l.updatedAt, locale))}</span>
                  <span className="inline-flex items-center gap-1 font-bold text-ink opacity-0 transition-opacity duration-300 group-hover:opacity-100"><PenLine size={13} /> {m.open}</span>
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
  const m = useT(lettersMessages);
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.7, ease: EASE }} className="mt-10 overflow-hidden rounded-3xl bg-ink p-8 text-white sm:p-12">
      <div className="grid items-center gap-10 md:grid-cols-[1fr_auto]">
        <div className="max-w-md">
          <p className="text-3xl font-bold leading-tight tracking-[-0.03em]">{m.emptyTitle}</p>
          <p className="mt-3 font-body text-[15px] leading-relaxed text-white/65">{m.emptyText}</p>
          <button type="button" onClick={onNew} className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[14px] font-bold text-ink transition-colors hover:bg-saffron">{m.emptyCta} <ArrowRight size={16} /></button>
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
  const m = useT(lettersMessages);
  const locale = useLocale();
  const to = useHref();
  const STEPS = m.steps;
  const TONES = TONE_IDS.map((id) => ({ id, ...m.tones[id] }));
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
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEP_COUNT - 2)), 2600);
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
          company: company.trim(), role: role.trim(), tone, lang: picked.data.lang ?? CV_DEFAULTS[locale].lang, resumeId: picked.id,
          content: { recipient: out.recipient, opening: out.opening, body: out.body, closing: out.closing, signOff: out.signOff },
        },
      });
      router.push(to('letters', saved.id));
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      setError(e instanceof Error ? e.message : m.writeFailed);
      setPhase('form');
    }
  }

  async function blank() {
    setError(''); setPhase('busy'); setStep(STEPS.length - 1);
    // A blank letter is written in the CV's language, or the site's when
    // there is no CV.
    const lang = picked?.data.lang ?? CV_DEFAULTS[locale].lang;
    const copy = letterCopy[letterLocale(lang, locale)];
    try {
      const saved = await api<{ id: string }>('/api/cover-letters', {
        method: 'POST',
        json: {
          company: company.trim(), role: role.trim(), tone, resumeId: picked?.id ?? null,
          lang,
          content: { recipient: company.trim() ? copy.recipientTeam(company.trim()) : copy.recipientGeneric, opening: '', body: [''], closing: '', signOff: copy.signOff },
        },
      });
      router.push(to('letters', saved.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : m.createFailed);
      setPhase('form');
    }
  }

  return (
    <motion.div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-4 backdrop-blur-sm sm:p-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => { if (e.target === e.currentTarget && phase === 'form') onClose(); }}>
      <motion.div role="dialog" aria-modal="true" aria-labelledby="new-letter-title" className="relative w-full max-w-2xl rounded-3xl bg-white p-6 shadow-lift sm:p-8" initial={{ opacity: 0, y: 30, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.98 }} transition={{ duration: 0.5, ease: EASE }}>
        {phase === 'form' && (
          <button type="button" onClick={onClose} className="absolute right-4 top-4 grid size-9 place-items-center rounded-full text-mute hover:bg-cloud hover:text-ink" aria-label={m.close}><X size={18} /></button>
        )}
        <h2 id="new-letter-title" className="text-2xl font-bold tracking-[-0.03em]">{m.newLetter}</h2>

        <AnimatePresence mode="wait" initial={false}>
          {phase === 'busy' ? (
            <motion.div key="busy" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-8 py-8">
              <LetterSheet />
              <div className="min-w-0 flex-1">
                <Progress steps={STEPS} step={step} />
                <button type="button" onClick={() => { abort.current?.abort(); setPhase('form'); }} className="mt-8 text-[13.5px] font-bold text-mute hover:text-ink">{m.cancel}</button>
              </div>
            </motion.div>
          ) : (
            <motion.div key="form" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-6 space-y-6">
              <div>
                <span className="mb-2 block text-[12.5px] font-bold text-ink-2">{m.startFrom}</span>
                {resumes.length === 0 ? (
                  <div className="rounded-2xl bg-saffron-soft p-4 text-[14px] text-ink-2">
                    {m.noCv[0]} <Link href={to('create')} className="font-bold text-ink underline underline-offset-2">{m.noCv[1]}</Link> {m.noCv[2]}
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
                          <span className="block truncate text-[12px] text-mute">{r.kind === 'tailored' && r.jobCompany ? m.tailoredFor(r.jobCompany) : m.cvEdited(when(r.updatedAt, locale))}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={m.company} value={company} onChange={setCompany} placeholder={m.companyPlaceholder} maxLength={150} />
                <Field label={m.role} value={role} onChange={setRole} placeholder={m.rolePlaceholder} maxLength={150} />
              </div>
              <Area label={m.adLabel} value={ad} onChange={setAd} minRows={4} maxLength={20000} placeholder={m.adPlaceholder} />
              <div>
                <span className="mb-2 block text-[12.5px] font-bold text-ink-2">{m.tone}</span>
                <div className="overflow-x-auto"><div className="min-w-[30rem]"><Segmented value={tone} options={TONES} onChange={setTone} /></div></div>
                <p className="mt-2 text-[12.5px] text-mute">{TONES.find((t) => t.id === tone)?.hint}</p>
              </div>
              <AnimatePresence>
                {error && <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="rounded-xl bg-coral-soft px-4 py-3 text-[13.5px] font-medium text-coral-deep">{error}</motion.p>}
              </AnimatePresence>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                <button type="button" onClick={blank} className="text-[13.5px] font-bold text-mute hover:text-ink">{m.blank}</button>
                <Button onClick={generate} disabled={!canGenerate}>{m.generate} <ArrowRight size={16} /></Button>
              </div>
              {!canGenerate && resumes.length > 0 && <p className="-mt-3 text-right text-[12px] text-mute">{m.needRole}</p>}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

/** What is happening now, over a bar that fills as it goes. */
export function Progress({ steps, step }: { steps: string[]; step: number }) {
  const at = Math.max(0, Math.min(step, steps.length - 1));
  return (
    <div className="w-full max-w-sm" aria-live="polite">
      <AnimatePresence mode="wait">
        <motion.p key={at} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3, ease: EASE }} className="text-[15px] font-bold">
          {steps[at]}
        </motion.p>
      </AnimatePresence>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-line">
        <motion.div className="h-full rounded-full bg-violet" animate={{ width: `${((at + 1) / steps.length) * 100}%` }} transition={{ duration: 0.8, ease: EASE }} />
      </div>
    </div>
  );
}

/** A letter whose lines write themselves while the draft is prepared. */
function LetterSheet() {
  const lines = [70, 92, 88, 95, 60, 0, 90, 84, 93, 48, 0, 36];
  return (
    <div aria-hidden className="hidden h-44 w-32 flex-none rounded-lg bg-white p-4 shadow-paper ring-1 ring-black/5 sm:block">
      <div className="h-2 w-12 rounded bg-violet/70" />
      <div className="mt-3 space-y-1.5">
        {lines.map((w, i) => w === 0 ? <div key={i} className="h-1.5" /> : (
          <motion.div key={i} className="h-1 origin-left rounded bg-ink/15" style={{ width: `${w}%` }}
            initial={{ scaleX: 0 }} animate={{ scaleX: [0, 1, 1, 0] }} transition={{ duration: 5, times: [0, 0.12, 0.85, 1], delay: i * 0.25, repeat: Infinity, repeatDelay: 0.6, ease: 'easeOut' }} />
        ))}
      </div>
    </div>
  );
}
