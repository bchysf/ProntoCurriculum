'use client';

import { useState } from 'react';
import {
  AnimatePresence, motion, useMotionValueEvent, useTransform, type MotionValue,
} from 'motion/react';
import { Check, Download } from 'lucide-react';
import { PinnedScene } from '@/components/motion/Scroll';
import { TemplateThumb } from '@/components/cv/TemplateThumb';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;

const SCENES = [
  {
    title: 'Scrivi, o parti dal CV che hai già.',
    body: 'Carica un PDF o un file Word e ritrovi tutto nei campi giusti. Oppure compila da zero: ogni sezione ti dice cosa scrivere e cosa evitare.',
    color: 'cobalt',
  },
  {
    title: 'Scegli il design. Cambialo quando vuoi.',
    body: 'Dodici modelli, otto colori, sei caratteri. Il contenuto resta lo stesso: passi da un modello all’altro con un clic.',
    color: 'coral',
  },
  {
    title: 'Adatta il CV a ogni annuncio.',
    body: 'Incolla l’offerta di lavoro: vedi quali parole chiave mancano e quali esperienze mettere in primo piano. Senza inventare nulla.',
    color: 'teal',
  },
  {
    title: 'Scarica e invia.',
    body: 'Il PDF è identico all’anteprima, con testo selezionabile che i software di selezione leggono correttamente. Anche in Word.',
    color: 'violet',
  },
] as const;

export function Story() {
  return (
    <div id="come-funziona" className="relative bg-cloud">
      <PinnedScene length={4.4}>
        {(p) => <Stage progress={p} />}
      </PinnedScene>
    </div>
  );
}

function Stage({ progress }: { progress: MotionValue<number> }) {
  const [scene, setScene] = useState(0);
  useMotionValueEvent(progress, 'change', (v) => setScene(Math.max(0, Math.min(SCENES.length - 1, Math.floor(v * SCENES.length)))));
  const local = (i: number) => useTransform(progress, [i / SCENES.length, (i + 1) / SCENES.length], [0, 1], { clamp: true });
  const p0 = local(0), p1 = local(1), p2 = local(2), p3 = local(3);
  const s = SCENES[scene];

  return (
    <div className="mx-auto grid h-full max-w-7xl content-center items-center gap-6 px-6 py-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-10 lg:py-24">
      <div>
        {/* Progress rail */}
        <div className="mb-10 flex gap-2" role="tablist" aria-label="Passaggi">
          {SCENES.map((x, i) => (
            <div key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" role="tab" aria-selected={i === scene}>
              <motion.div className="h-full origin-left rounded-full" style={{ scaleX: [p0, p1, p2, p3][i], background: `var(--color-${x.color})` }} />
            </div>
          ))}
        </div>
        <div className="relative min-h-[230px] lg:min-h-[300px]">
          <AnimatePresence mode="wait">
            <motion.div key={scene} initial={{ opacity: 0, y: 30, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -20, filter: 'blur(6px)' }} transition={{ duration: 0.55, ease: EASE }}>
              <p className="mb-4 text-[15px] font-bold" style={{ color: `var(--color-${s.color})` }}>{scene + 1} di {SCENES.length}</p>
              <h2 className="text-[clamp(2.2rem,4.4vw,3.8rem)] font-bold leading-[1.02] tracking-[-0.035em]">{s.title}</h2>
              <p className="mt-6 max-w-md font-body text-lg leading-relaxed text-mute">{s.body}</p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="relative h-[40svh] lg:h-[min(64vh,620px)]">
        <SceneFrame show={scene === 0}><WriteScene p={p0} /></SceneFrame>
        <SceneFrame show={scene === 1}><DesignScene p={p1} /></SceneFrame>
        <SceneFrame show={scene === 2}><TailorScene p={p2} /></SceneFrame>
        <SceneFrame show={scene === 3}><ExportScene p={p3} /></SceneFrame>
      </div>
    </div>
  );
}

function SceneFrame({ show, children }: { show: boolean; children: React.ReactNode }) {
  return (
    <motion.div
      className="absolute inset-0"
      initial={false}
      animate={show ? { opacity: 1, scale: 1, y: 0, pointerEvents: 'auto' } : { opacity: 0, scale: 0.94, y: 30, pointerEvents: 'none' }}
      transition={{ duration: 0.6, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/* ── 1. Write: fields fill in as you scroll ─────────────────────────────── */
const FIELDS = [
  ['Ruolo', 'Marketing Manager'],
  ['Azienda', 'Gruppo Alimentare Brera'],
  ['Periodo', '03/2021 – oggi'],
] as const;
const BULLETS = [
  'Guido un team di 6 persone tra brand e performance',
  'Costo per acquisizione ridotto del 22% in 12 mesi',
  'Lanciato l’e-commerce diretto: 11% del fatturato',
];

function Typed({ text, p, from, to }: { text: string; p: MotionValue<number>; from: number; to: number }) {
  const [n, setN] = useState(0);
  useMotionValueEvent(p, 'change', (v) => setN(Math.round(Math.min(1, Math.max(0, (v - from) / (to - from))) * text.length)));
  return <>{text.slice(0, n)}{n > 0 && n < text.length && <span className="ml-px inline-block h-[1em] w-[2px] translate-y-[2px] animate-pulse bg-cobalt" />}</>;
}

function WriteScene({ p }: { p: MotionValue<number> }) {
  const importY = useTransform(p, [0, 0.25], [0, -40]);
  const importO = useTransform(p, [0, 0.2, 0.3], [1, 1, 0]);
  return (
    <div className="relative h-full">
      <div className="absolute inset-y-0 right-0 w-[70%] rotate-[2deg]"><TemplateThumb id="aurora" className="shadow-paper" /></div>
      <motion.div className="absolute left-0 top-[8%] w-[72%] rounded-3xl bg-white p-6 shadow-lift ring-1 ring-black/5">
        <div className="mb-5 flex items-center justify-between">
          <span className="text-lg font-bold">Esperienza</span>
          <span className="rounded-full bg-cobalt-soft px-3 py-1 text-[12px] font-bold text-cobalt-deep">Salvato</span>
        </div>
        <div className="space-y-3">
          {FIELDS.map(([label, value], i) => (
            <label key={label} className="block">
              <span className="text-[12px] font-medium text-mute">{label}</span>
              <div className="mt-1 h-11 rounded-xl border border-line bg-cloud/60 px-3.5 py-2.5 text-[15px] font-medium">
                <Typed text={value} p={p} from={0.2 + i * 0.12} to={0.3 + i * 0.12} />
              </div>
            </label>
          ))}
          <div>
            <span className="text-[12px] font-medium text-mute">Risultati</span>
            <ul className="mt-1 space-y-1.5 rounded-xl border border-line bg-cloud/60 px-3.5 py-3 text-[14px]">
              {BULLETS.map((b, i) => (
                <li key={b} className="flex gap-2"><span className="mt-2 size-1.5 flex-none rounded-full bg-cobalt" /><span><Typed text={b} p={p} from={0.56 + i * 0.13} to={0.66 + i * 0.13} /></span></li>
              ))}
            </ul>
          </div>
        </div>
      </motion.div>
      <motion.div style={{ y: importY, opacity: importO }} className="absolute bottom-[6%] left-[6%] flex items-center gap-3 rounded-2xl bg-ink px-5 py-4 text-white shadow-lift">
        <span className="grid size-10 place-items-center rounded-xl bg-cobalt text-[12px] font-bold">PDF</span>
        <span className="text-[14px]"><b className="block">CV_Giulia_2023.pdf</b><span className="text-white/60">Importazione in corso</span></span>
      </motion.div>
    </div>
  );
}

/* ── 2. Design: a carousel of real templates scrubbed by scroll ────────── */
const DESIGN_ROW = ['aurora', 'milano', 'vetrina', 'percorso', 'fascia', 'monogramma', 'torino'];
function DesignScene({ p }: { p: MotionValue<number> }) {
  const x = useTransform(p, [0, 1], ['6%', '-58%']);
  return (
    <div className="relative flex h-full items-center overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
      <motion.div style={{ x }} className="flex gap-6">
        {DESIGN_ROW.map((id, i) => (
          <motion.div key={id} className="w-[240px] flex-none" style={{ rotate: i % 2 ? 2 : -2 }} whileHover={{ y: -10, rotate: 0 }}>
            <TemplateThumb id={id} className="shadow-paper" />
          </motion.div>
        ))}
      </motion.div>
    </div>
  );
}

/* ── 3. Tailor: keywords light up, match score climbs ─────────────────── */
const KEYWORDS = ['budget', 'e-commerce', 'GA4', 'team', 'retail', 'performance'];
function TailorScene({ p }: { p: MotionValue<number> }) {
  const [score, setScore] = useState(54);
  const [lit, setLit] = useState(0);
  useMotionValueEvent(p, 'change', (v) => { setScore(Math.round(54 + v * 37)); setLit(Math.round(v * KEYWORDS.length)); });
  return (
    <div className="grid h-full grid-cols-2 gap-3 sm:gap-5">
      <div className="overflow-hidden rounded-3xl bg-white p-4 shadow-card sm:p-6 ring-1 ring-black/5">
        <p className="text-[12px] font-medium text-mute">Annuncio</p>
        <p className="mt-1 text-[15px] font-bold leading-snug sm:text-lg">Head of Marketing, Milano</p>
        <p className="mt-3 font-body text-[12px] leading-6 sm:mt-4 sm:text-[14px] sm:leading-7 text-ink-2">
          Cerchiamo una persona che gestisca il{' '}<Hl on={lit > 0}>budget</Hl>{' '}media, faccia crescere l&rsquo;
          <Hl on={lit > 1}>e-commerce</Hl>{' '}e misuri i risultati con{' '}<Hl on={lit > 2}>GA4</Hl>. Guiderai un{' '}
          <Hl on={lit > 3}>team</Hl>{' '}di cinque persone nel settore{' '}<Hl on={lit > 4}>retail</Hl>, con obiettivi di{' '}
          <Hl on={lit > 5}>performance</Hl>{' '}trimestrali.
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:gap-5">
        <div className="rounded-3xl bg-ink p-4 sm:p-6 text-white shadow-lift">
          <p className="text-[13px] text-white/60">Corrispondenza</p>
          <p className="mt-1 text-4xl sm:text-6xl font-black tabular-nums tracking-tight">{score}<span className="text-lg text-white/50 sm:text-2xl">/100</span></p>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
            <motion.div className="h-full rounded-full bg-teal" style={{ width: `${score}%` }} />
          </div>
        </div>
        <div className="flex-1 overflow-hidden rounded-3xl bg-white p-4 sm:p-6 shadow-card ring-1 ring-black/5">
          <p className="text-[12px] font-medium text-mute">Parole chiave</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {KEYWORDS.map((k, i) => (
              <motion.li key={k} layout className={cn('flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-[13px] font-bold transition-colors duration-500', i < lit ? 'bg-teal-soft text-teal-deep' : 'bg-cloud text-mute')}>
                {i < lit && <Check size={13} strokeWidth={3} />}{k}
              </motion.li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
function Hl({ on, children }: { on: boolean; children: React.ReactNode }) {
  return (
    <span className="relative inline-block font-semibold">
      <motion.span aria-hidden className="absolute inset-x-[-3px] bottom-0.5 top-0.5 -z-0 origin-left rounded bg-saffron/45" initial={false} animate={{ scaleX: on ? 1 : 0 }} transition={{ duration: 0.5, ease: EASE }} />
      <span className="relative">{children}</span>
    </span>
  );
}

/* ── 4. Export: the pages fan out and the file downloads ───────────────── */
function ExportScene({ p }: { p: MotionValue<number> }) {
  const r1 = useTransform(p, [0, 0.6], [0, -9]);
  const r2 = useTransform(p, [0, 0.6], [0, 7]);
  const x1 = useTransform(p, [0, 0.6], [0, -70]);
  const x2 = useTransform(p, [0, 0.6], [0, 70]);
  const bar = useTransform(p, [0.35, 0.85], ['0%', '100%']);
  const done = useTransform(p, [0.84, 0.9], [0, 1]);
  return (
    <div className="relative grid h-full place-items-center">
      <div className="relative w-[46%]">
        <motion.div style={{ rotate: r1, x: x1 }} className="absolute inset-0"><TemplateThumb id="milano" accent="violet" className="shadow-paper" /></motion.div>
        <motion.div style={{ rotate: r2, x: x2 }} className="absolute inset-0"><TemplateThumb id="classico" className="shadow-paper" /></motion.div>
        <div className="relative"><TemplateThumb id="aurora" accent="violet" className="shadow-lift" /></div>
      </div>
      <div className="absolute bottom-[4%] left-1/2 w-[340px] -translate-x-1/2 rounded-2xl bg-white p-4 shadow-lift ring-1 ring-black/5">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-violet text-white"><Download size={18} /></span>
          <div className="flex-1">
            <p className="text-[14px] font-bold">CV-Giulia-Ferraro.pdf</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-cloud"><motion.div className="h-full rounded-full bg-violet" style={{ width: bar }} /></div>
          </div>
          <motion.span style={{ opacity: done, scale: done }} className="grid size-7 place-items-center rounded-full bg-teal text-white"><Check size={15} strokeWidth={3} /></motion.span>
        </div>
      </div>
    </div>
  );
}
