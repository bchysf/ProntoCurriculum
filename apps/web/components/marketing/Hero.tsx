'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence, motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform,
} from 'motion/react';
import { ArrowRight, Check, FileDown } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { Magnetic } from '@/components/motion/Magnetic';
import { RevealText } from '@/components/motion/Reveal';
import { ScaledDocument } from '@/components/cv/ScaledDocument';
import { SAMPLE } from '@/templates/sample';
import { defaultDesign, type Accent, type Design, type ResumeData } from '@/lib/resume/schema';
import { ACCENT_HEX } from '@/templates/tokens';
import { getTemplate } from '@/templates/registry';

const EASE = [0.16, 1, 0.3, 1] as const;

/* The CV in the hero is not a picture: it is the real template engine,
   fed a document that grows over time, then cycled through layouts. What
   the visitor watches is exactly what the product produces. */
const CYCLE: { template: string; accent: Accent }[] = [
  { template: 'aurora', accent: 'cobalt' },
  { template: 'milano', accent: 'teal' },
  { template: 'fascia', accent: 'saffron' },
  { template: 'percorso', accent: 'violet' },
  { template: 'vetrina', accent: 'coral' },
];
const SWATCHES: Accent[] = ['cobalt', 'teal', 'saffron', 'violet', 'coral'];

/** Builds the sample CV up step by step: name typed, then each section. */
function useWritingDocument(active: boolean): { data: ResumeData; done: boolean } {
  const [step, setStep] = useState(active ? 0 : 999);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setStep((s) => (s >= 40 ? (clearInterval(id), s) : s + 1)), 70);
    return () => clearInterval(id);
  }, [active]);

  return useMemo(() => {
    const full = SAMPLE;
    const name = `${full.personal.firstName} ${full.personal.lastName}`;
    const typed = name.slice(0, Math.min(name.length, step));
    const [first, ...rest] = typed.split(' ');
    const after = step - name.length; // ticks since the name finished
    const data: ResumeData = {
      ...full,
      personal: {
        ...full.personal,
        firstName: first ?? '',
        lastName: rest.join(' '),
        title: after > 1 ? full.personal.title : '',
        email: after > 3 ? full.personal.email : '',
        phone: after > 3 ? full.personal.phone : '',
        city: after > 3 ? full.personal.city : '',
        linkedin: after > 4 ? full.personal.linkedin : '',
        photo: after > 5 ? full.personal.photo : '',
      },
      summary: after > 7 ? full.summary : '',
      experience: full.experience.slice(0, after > 9 ? Math.min(full.experience.length, Math.floor((after - 9) / 3) + 1) : 0),
      education: after > 17 ? full.education : [],
      skills: after > 19 ? full.skills : [],
      languages: after > 21 ? full.languages : [],
      certifications: [],
      privacyClause: false,
    };
    return { data, done: after > 21 };
  }, [step]);
}

export function Hero() {
  const reduce = useReducedMotion() ?? false;
  const { data, done } = useWritingDocument(!reduce);
  const [i, setI] = useState(0);

  useEffect(() => {
    if (!done || reduce) return;
    const id = setInterval(() => setI((n) => (n + 1) % CYCLE.length), 3400);
    return () => clearInterval(id);
  }, [done, reduce]);

  const look = CYCLE[i];
  const design: Design = { ...defaultDesign(), template: look.template, accent: look.accent, font: getTemplate(look.template).defaults.font };
  const hex = ACCENT_HEX[look.accent].main;

  // Pointer parallax for the floating cards.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 60, damping: 18 });
  const sy = useSpring(py, { stiffness: 60, damping: 18 });
  const near = (k: number) => ({ x: useTransform(sx, (v) => v * k), y: useTransform(sy, (v) => v * k) });
  const p1 = near(18), p2 = near(-26), p3 = near(30), p4 = near(-14);

  // Scroll: the stage tilts back and drifts up as the hero leaves.
  const stageRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: stageRef, offset: ['start start', 'end start'] });
  const tilt = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 14]);
  const lift = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -120]);
  const fade = useTransform(scrollYProgress, [0, 0.9], [1, 0.2]);

  return (
    <section
      className="relative overflow-hidden pb-24 pt-32 md:pb-32 md:pt-40"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        px.set((e.clientX - r.left) / r.width - 0.5);
        py.set((e.clientY - r.top) / r.height - 0.5);
      }}
    >
      <Backdrop hex={hex} />

      <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-6 lg:grid-cols-[1.05fr_1fr]">
        <div className="relative z-10">
          <h1 className="text-[clamp(2.9rem,7.2vw,6.2rem)] font-bold leading-[0.98] tracking-[-0.045em]">
            <RevealText text="Il curriculum che ti porta" />{' '}
            <span className="relative inline-block whitespace-nowrap">
              <RevealText text="al colloquio." delay={0.3} />
              <motion.svg
                aria-hidden viewBox="0 0 300 24" preserveAspectRatio="none"
                className="absolute -bottom-[0.12em] left-0 h-[0.22em] w-full overflow-visible"
              >
                <motion.path
                  d="M3 16 C 60 4, 140 4, 200 12 S 280 20, 297 8"
                  fill="none" strokeWidth="7" strokeLinecap="round"
                  animate={{ stroke: hex }}
                  initial={{ pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true }}
                  transition={{ pathLength: { delay: 1, duration: 1.1, ease: EASE }, stroke: { duration: 0.8 } }}
                />
              </motion.svg>
            </span>
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7, duration: 0.9, ease: EASE }}
            className="mt-8 max-w-xl font-body text-lg leading-relaxed text-mute md:text-xl"
          >
            Scrivi una volta, scegli tra dodici modelli e scarica un PDF identico all&rsquo;anteprima.
            In italiano, leggibile dai software di selezione, senza abbonamenti.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.85, duration: 0.9, ease: EASE }}
            className="mt-10 flex flex-wrap items-center gap-3"
          >
            <Magnetic><ButtonLink href="/crea-cv" size="lg" icon={<ArrowRight size={18} />}>Crea il tuo CV</ButtonLink></Magnetic>
            <ButtonLink href="/modelli-cv" size="lg" variant="outline">Vedi i modelli</ButtonLink>
          </motion.div>

          <motion.ul
            initial="hidden" animate="show"
            variants={{ show: { transition: { staggerChildren: 0.08, delayChildren: 1.05 } } }}
            className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-ink-2"
          >
            {['Gratis fino al download', 'Importa il CV che hai già', 'Europass e formato PA'].map((t) => (
              <motion.li key={t} variants={{ hidden: { opacity: 0, x: -12 }, show: { opacity: 1, x: 0, transition: { duration: 0.6, ease: EASE } } }} className="flex items-center gap-2">
                <span className="grid size-5 place-items-center rounded-full bg-teal-soft text-teal-deep"><Check size={13} strokeWidth={3} /></span>
                {t}
              </motion.li>
            ))}
          </motion.ul>
        </div>

        {/* Stage */}
        <motion.div ref={stageRef} style={{ y: lift, opacity: fade }} className="relative mx-auto w-full max-w-[520px] [perspective:1600px]">
          <motion.div
            style={{ rotateX: tilt }}
            initial={{ opacity: 0, y: 60, rotateX: 18, rotateZ: -3 }}
            animate={{ opacity: 1, y: 0, rotateX: 0, rotateZ: -1.5 }}
            transition={{ duration: 1.4, ease: EASE, delay: 0.2 }}
            className="relative origin-bottom"
          >
            <div className="relative overflow-hidden rounded-[10px] bg-white shadow-lift ring-1 ring-black/5" style={{ aspectRatio: '794 / 1123' }}>
              <AnimatePresence initial={false}>
                <motion.div
                  key={look.template}
                  className="absolute inset-0 bg-white"
                  initial={{ clipPath: 'inset(0 0 100% 0)' }}
                  animate={{ clipPath: 'inset(0 0 0% 0)' }}
                  exit={{ opacity: 0, transition: { duration: 0.4, delay: 0.5 } }}
                  transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
                >
                  <ScaledDocument data={data} design={design} firstPageOnly />
                </motion.div>
              </AnimatePresence>
              {/* Scan line that rides the wipe */}
              <motion.div
                key={`scan-${look.template}`}
                aria-hidden
                className="pointer-events-none absolute inset-x-0 h-[3px]"
                style={{ background: hex, boxShadow: `0 0 0 6px ${hex}22` }}
                initial={{ top: '0%', opacity: i === 0 && !done ? 0 : 1 }}
                animate={{ top: '100%', opacity: 0 }}
                transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
              />
            </div>
          </motion.div>

          {/* Floating cards */}
          <Float style={p1} className="-left-4 -top-7 sm:-left-12" delay={1.4}>
            <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-lift ring-1 ring-black/5">
              <span className="text-[12px] font-medium text-mute">Modello</span>
              <span className="relative h-5 w-24 overflow-hidden text-[15px] font-bold">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span key={look.template} className="absolute inset-0"
                    initial={{ y: '100%' }} animate={{ y: '0%' }} exit={{ y: '-100%' }} transition={{ duration: 0.5, ease: EASE }}>
                    {getTemplate(look.template).name}
                  </motion.span>
                </AnimatePresence>
              </span>
            </div>
          </Float>

          <Float style={p2} className="-right-3 top-[34%] sm:-right-12" delay={1.6}>
            <div className="flex items-center gap-2 rounded-full bg-white p-2 shadow-lift ring-1 ring-black/5">
              {SWATCHES.map((a) => (
                <span key={a} className="relative grid size-7 place-items-center">
                  {a === look.accent && (
                    <motion.span layoutId="swatch-ring" className="absolute inset-0 rounded-full ring-2" style={{ ['--tw-ring-color' as string]: ACCENT_HEX[a].main }} transition={{ type: 'spring', stiffness: 400, damping: 30 }} />
                  )}
                  <span className="size-5 rounded-full" style={{ background: ACCENT_HEX[a].main }} />
                </span>
              ))}
            </div>
          </Float>

          <Float style={p3} className="-left-4 bottom-24 sm:-left-20" delay={1.8}>
            <ScoreCard hex={hex} />
          </Float>

          <Float style={p4} className="-bottom-5 right-6" delay={2}>
            <div className="flex items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-white shadow-lift">
              <span className="grid size-9 place-items-center rounded-xl" style={{ background: hex }}><FileDown size={18} /></span>
              <span className="text-[13px] leading-tight"><b className="block text-[14px]">PDF pronto</b><span className="text-white/60">identico all&rsquo;anteprima</span></span>
            </div>
          </Float>
        </motion.div>
      </div>
    </section>
  );
}

function Float({ children, className, style, delay }: {
  children: React.ReactNode; className: string; delay: number;
  style: { x: ReturnType<typeof useTransform<number, number>>; y: ReturnType<typeof useTransform<number, number>> };
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div style={style} className={`absolute z-10 ${className}`}>
      <motion.div
        initial={{ opacity: 0, scale: 0.8, y: 20 }}
        animate={reduce ? { opacity: 1, scale: 1, y: 0 } : { opacity: 1, scale: 1, y: [0, -8, 0] }}
        transition={{
          opacity: { delay, duration: 0.6 }, scale: { delay, duration: 0.7, ease: EASE },
          y: { delay: delay + 0.7, duration: 5, repeat: Infinity, ease: 'easeInOut' },
        }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

function ScoreCard({ hex }: { hex: string }) {
  const score = 94;
  const C = 2 * Math.PI * 20;
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white py-3 pl-3 pr-5 shadow-lift ring-1 ring-black/5">
      <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden>
        <circle cx="26" cy="26" r="20" fill="none" stroke="var(--color-line)" strokeWidth="5" />
        <motion.circle
          cx="26" cy="26" r="20" fill="none" strokeWidth="5" strokeLinecap="round" transform="rotate(-90 26 26)"
          strokeDasharray={C}
          initial={{ strokeDashoffset: C }}
          animate={{ strokeDashoffset: C * (1 - score / 100), stroke: hex }}
          transition={{ strokeDashoffset: { delay: 2, duration: 1.6, ease: EASE }, stroke: { duration: 0.8 } }}
        />
        <text x="26" y="30.5" textAnchor="middle" className="fill-ink text-[13px] font-bold">{score}</text>
      </svg>
      <span className="text-[13px] leading-tight"><b className="block text-[14px]">Leggibilità</b><span className="text-mute">software di selezione</span></span>
    </div>
  );
}

/** Flat colour shapes, no glows: a big tinted disc that follows the current
 *  accent, a saffron square and a dotted field. */
function Backdrop({ hex }: { hex: string }) {
  const reduce = useReducedMotion();
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-0">
      <div className="absolute inset-0 [background-image:radial-gradient(var(--color-line)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
      <motion.div
        className="absolute -right-[12%] top-[6%] size-[62vw] max-w-[860px] rounded-full opacity-[0.12] lg:size-[48vw]"
        animate={{ backgroundColor: hex, rotate: reduce ? 0 : 360 }}
        transition={{ backgroundColor: { duration: 1 }, rotate: { duration: 80, repeat: Infinity, ease: 'linear' } }}
      />
      <motion.div
        className="absolute bottom-[8%] left-[44%] hidden size-28 rounded-[28px] bg-saffron lg:block"
        initial={{ rotate: -18, scale: 0 }} animate={{ rotate: 12, scale: 1 }} transition={{ delay: 1.2, duration: 1.2, ease: EASE }}
      />
      <motion.div
        className="absolute right-[6%] top-[14%] hidden size-14 rounded-full bg-coral lg:block"
        initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.4, duration: 0.9, ease: EASE }}
      />
    </div>
  );
}
