'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Copy, FileUp, Mail, MoreHorizontal, PenLine, Target, Trash2, Unlock } from 'lucide-react';
import { ScaledDocument } from '@/components/cv/ScaledDocument';
import { TemplateThumb } from '@/components/cv/TemplateThumb';
import { runChecks, score } from '@/components/editor/CheckPanel';
import type { Design, ResumeData } from '@/lib/resume/schema';
import { api } from '@/lib/client/api';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;

export type DocItem = {
  id: string; title: string; kind: 'base' | 'tailored'; updatedAt: string; jobTitle: string | null; jobCompany: string | null;
  matchScore: number | null; unlocked: boolean; data: ResumeData; design: Design;
};

const when = (iso: string) => {
  const d = new Date(iso), diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return 'adesso';
  if (diff < 3600) return `${Math.floor(diff / 60)} min fa`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} ore fa`;
  if (diff < 172800) return 'ieri';
  return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
};

export function Documents({ firstName, items, applications }: { firstName: string; items: DocItem[]; applications: number }) {
  const latest = items[0];
  const latestScore = latest ? score(runChecks(latest.data, latest.design)) : 0;
  return (
    <div className="mx-auto max-w-6xl">
      <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="text-[clamp(2.2rem,4.4vw,3.4rem)] font-bold leading-[1] tracking-[-0.04em]">
        {firstName ? `Ciao ${firstName}.` : 'I tuoi documenti.'}
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mt-3 font-body text-[16px] text-mute">
        {items.length === 0 ? 'Iniziamo dal curriculum: ci vogliono pochi minuti.' : `${items.length} ${items.length === 1 ? 'curriculum' : 'curriculum'} e ${applications} ${applications === 1 ? 'candidatura' : 'candidature'} in corso.`}
      </motion.p>

      <motion.div initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.06, delayChildren: 0.15 } } }} className="mt-10 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Action href="/crea-cv" icon={<PenLine size={19} />} tone="bg-cobalt text-white" title="Nuovo CV" sub="Da zero o da un modello" dark />
        <Action href="/crea-cv" icon={<FileUp size={19} />} tone="bg-teal-soft text-teal-deep" title="Importa un CV" sub="PDF, Word o LinkedIn" />
        <Action href="/area-personale/adatta" icon={<Target size={19} />} tone="bg-coral-soft text-coral-deep" title="Adatta a un annuncio" sub="Parole chiave e corrispondenza" />
        <Action href="/area-personale/lettere" icon={<Mail size={19} />} tone="bg-violet-soft text-violet-deep" title="Lettera di presentazione" sub="Partendo dal tuo CV" />
      </motion.div>

      {latest && latestScore < 80 && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, ease: EASE, duration: 0.6 }} className="mt-6 flex flex-wrap items-center gap-5 rounded-3xl bg-white p-5 shadow-card">
          <Ring value={latestScore} />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold">“{latest.title}” è completo al {latestScore}%</p>
            <p className="mt-0.5 font-body text-[14px] text-mute">Apri il pannello Controllo nell’editor per vedere cosa manca.</p>
          </div>
          <Link href={`/editor/${latest.id}`} className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-[13.5px] font-bold text-white hover:bg-ink-2">Completa <ArrowRight size={15} /></Link>
        </motion.div>
      )}

      <h2 className="mt-14 text-xl font-bold tracking-[-0.02em]">Curriculum</h2>
      {items.length === 0 ? <Empty /> : (
        <ul className="mt-5 grid grid-cols-2 gap-x-5 gap-y-9 md:grid-cols-3 xl:grid-cols-4">
          <AnimatePresence initial={false}>
            {items.map((it, i) => <DocCard key={it.id} it={it} i={i} />)}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}

function Action({ href, icon, tone, title, sub, dark }: { href: string; icon: React.ReactNode; tone: string; title: string; sub: string; dark?: boolean }) {
  return (
    <motion.div variants={{ h: { opacity: 0, y: 18 }, s: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } }}>
      <Link href={href} className={cn('group flex h-full items-center gap-4 rounded-2xl p-4 transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5', dark ? 'bg-ink text-white hover:shadow-lift' : 'bg-white shadow-card hover:shadow-lift')}>
        <span className={cn('grid size-11 flex-none place-items-center rounded-xl', tone)}>{icon}</span>
        <span className="min-w-0">
          <span className="block text-[15px] font-bold">{title}</span>
          <span className={cn('block truncate text-[13px]', dark ? 'text-white/60' : 'text-mute')}>{sub}</span>
        </span>
      </Link>
    </motion.div>
  );
}

function Ring({ value }: { value: number }) {
  const tone = value >= 80 ? 'var(--color-teal)' : value >= 55 ? 'var(--color-saffron)' : 'var(--color-coral)';
  return (
    <span className="relative grid size-14 place-items-center">
      <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90"><circle cx="20" cy="20" r="16" fill="none" stroke="var(--color-cloud)" strokeWidth="4" /><motion.circle cx="20" cy="20" r="16" fill="none" stroke={tone} strokeWidth="4" strokeLinecap="round" pathLength={100} strokeDasharray="100 100" initial={{ strokeDashoffset: 100 }} animate={{ strokeDashoffset: 100 - value }} transition={{ duration: 1.1, ease: EASE, delay: 0.5 }} /></svg>
      <span className="text-[13px] font-black">{value}</span>
    </span>
  );
}

function DocCard({ it, i }: { it: DocItem; i: number }) {
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(it.title);
  const [pending, start] = useTransition();
  const [gone, setGone] = useState(false);

  const act = (fn: () => Promise<unknown>) => start(async () => { try { await fn(); router.refresh(); } catch { /* list refresh shows the truth */ } });
  const duplicate = () => { setMenu(false); act(() => api(`/api/resumes/${it.id}/duplicate`, { method: 'POST', json: {} })); };
  const remove = () => { setGone(true); act(() => api(`/api/resumes/${it.id}`, { method: 'DELETE' })); };
  const rename = () => { setRenaming(false); if (title.trim() && title !== it.title) act(() => api(`/api/resumes/${it.id}`, { method: 'PATCH', json: { title: title.trim() } })); };

  if (gone) return null;
  return (
    <motion.li layout initial={{ opacity: 0, y: 30 }} animate={{ opacity: pending ? 0.6 : 1, y: 0, transition: { duration: 0.6, ease: EASE, delay: Math.min(i, 8) * 0.05 } }} exit={{ opacity: 0, scale: 0.9 }} className="relative">
      <Link href={`/editor/${it.id}`} aria-label={`Modifica ${title}`} className="group block">
        <div className="relative rounded-2xl bg-white p-3 shadow-card transition-[box-shadow,transform] duration-500 ease-[var(--ease-out-expo)] group-hover:-translate-y-1.5 group-hover:shadow-lift">
          <div aria-hidden className="overflow-hidden rounded-[6px] ring-1 ring-black/5" style={{ aspectRatio: '794 / 1123' }}>
            <ScaledDocument data={it.data} design={it.design} firstPageOnly />
          </div>
          <span className="absolute inset-x-3 bottom-3 flex translate-y-2 items-center justify-center gap-1.5 rounded-xl bg-ink/90 py-2.5 text-[13px] font-bold text-white opacity-0 backdrop-blur transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
            <PenLine size={14} /> Modifica
          </span>
          {it.kind === 'tailored' && it.matchScore != null && (
            <span className="absolute left-5 top-5 rounded-full bg-coral px-2.5 py-1 text-[11.5px] font-bold text-white shadow-card">{it.matchScore}% con l’annuncio</span>
          )}
        </div>
      </Link>
      <div className="mt-3 flex items-start gap-2 px-1">
        <div className="min-w-0 flex-1">
          {renaming ? (
            <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onBlur={rename} onKeyDown={(e) => { if (e.key === 'Enter') rename(); if (e.key === 'Escape') { setTitle(it.title); setRenaming(false); } }} className="w-full rounded-lg border border-cobalt px-2 py-1 text-[14.5px] font-bold outline-none" />
          ) : (
            <p className="truncate text-[14.5px] font-bold">{title}</p>
          )}
          <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-mute">
            {it.unlocked && <Unlock size={12} className="text-teal-deep" aria-label="Sbloccato" />}
            Modificato {when(it.updatedAt)}
          </p>
        </div>
        <div className="relative">
          <button type="button" onClick={() => { setMenu((m) => !m); setConfirm(false); }} className="grid size-8 place-items-center rounded-full text-mute hover:bg-white hover:text-ink" aria-label="Altre azioni" aria-expanded={menu}><MoreHorizontal size={18} /></button>
          <AnimatePresence>
            {menu && (
              <motion.div initial={{ opacity: 0, scale: 0.95, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className="absolute right-0 top-9 z-20 w-48 origin-top-right rounded-2xl bg-white p-1.5 shadow-lift ring-1 ring-black/5" onMouseLeave={() => setMenu(false)}>
                <MenuBtn icon={<PenLine size={15} />} onClick={() => { setMenu(false); setRenaming(true); }}>Rinomina</MenuBtn>
                <MenuBtn icon={<Copy size={15} />} onClick={duplicate}>Duplica</MenuBtn>
                <MenuBtn icon={<Target size={15} />} onClick={() => router.push(`/area-personale/adatta?cv=${it.id}`)}>Adatta a un annuncio</MenuBtn>
                <MenuBtn icon={<Trash2 size={15} />} danger onClick={() => (confirm ? remove() : setConfirm(true))}>{confirm ? 'Conferma eliminazione' : 'Elimina'}</MenuBtn>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.li>
  );
}

function MenuBtn({ icon, children, onClick, danger }: { icon: React.ReactNode; children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cn('flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13.5px] font-bold', danger ? 'text-coral-deep hover:bg-coral-soft' : 'text-ink-2 hover:bg-cloud')}>
      {icon}{children}
    </button>
  );
}

function Empty() {
  return (
    <div className="relative mt-5 overflow-hidden rounded-3xl bg-ink p-8 text-white sm:p-12">
      <div className="relative z-10 max-w-md">
        <p className="text-3xl font-bold leading-tight tracking-[-0.03em]">Il tuo primo CV, in pochi minuti.</p>
        <p className="mt-3 font-body text-[15px] leading-relaxed text-white/65">Importa quello che hai già o parti da zero. Il primo download è incluso.</p>
        <Link href="/crea-cv" className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[14px] font-bold text-ink hover:bg-saffron">Crea il CV <ArrowRight size={16} /></Link>
      </div>
      <div className="pointer-events-none absolute -bottom-24 right-0 hidden w-[46%] sm:block">
        {(['aurora', 'milano', 'fascia'] as const).map((id, k) => (
          <motion.div key={id} className="absolute w-[52%]" style={{ right: `${k * 22}%`, bottom: k * 18, zIndex: 3 - k }} initial={{ y: 80, rotate: 0, opacity: 0 }} animate={{ y: 0, rotate: [-4, 6, -10][k], opacity: 1 }} transition={{ duration: 1, ease: EASE, delay: 0.3 + k * 0.1 }}>
            <div className="shadow-[0_30px_60px_-20px_rgb(0_0_0/0.6)]"><TemplateThumb id={id} /></div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
