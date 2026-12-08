'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Logo } from '@/components/ui/Logo';
import { TemplateThumb } from '@/components/cv/TemplateThumb';
import type { Accent } from '@/lib/resume/schema';
import type { ReactNode } from 'react';
import { useHref, useT } from '@/lib/i18n/client';
import { authMessages } from './messages';

const EASE = [0.16, 1, 0.3, 1] as const;
const CYCLE: { accent: Accent; bg: string }[] = [
  { accent: 'cobalt', bg: '#2f45ff' },
  { accent: 'coral', bg: '#ff5a4e' },
  { accent: 'teal', bg: '#12b3a3' },
  { accent: 'violet', bg: '#7a5cff' },
];
const FAN = [
  { id: 'milano', x: '-38%', r: -9, z: 1, y: 28 },
  { id: 'aurora', x: '0%', r: 0, z: 3, y: 0 },
  { id: 'percorso', x: '38%', r: 9, z: 2, y: 28 },
];

export function AuthShell({ title, lead, side, children }: { title: string; lead: ReactNode; side: string; children: ReactNode }) {
  const t = useT(authMessages);
  const to = useHref();
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setI((n) => (n + 1) % CYCLE.length), 2800);
    return () => clearInterval(t);
  }, [reduce]);
  const c = CYCLE[i];

  return (
    <div className="grid min-h-svh lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-6 py-6 sm:px-12">
        <Link href={to('home')} aria-label={t.homeLabel} className="w-fit"><Logo /></Link>
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE }}
          className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-14"
        >
          <h1 className="text-[clamp(2.2rem,4vw,3.2rem)] font-bold leading-[1] tracking-[-0.04em]">{title}</h1>
          <div className="mt-4 font-body text-[16px] leading-relaxed text-mute">{lead}</div>
          <div className="mt-10">{children}</div>
        </motion.div>
      </div>

      <motion.aside
        aria-hidden
        className="relative hidden overflow-hidden lg:block"
        animate={{ backgroundColor: c.bg }}
        transition={{ duration: 1.1, ease: EASE }}
      >
        <motion.div className="absolute -left-24 -top-24 size-80 rounded-full bg-white/10" animate={reduce ? undefined : { scale: [1, 1.12, 1] }} transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }} />
        <motion.div className="absolute -bottom-20 right-10 size-56 rotate-12 rounded-[3rem] bg-saffron" animate={reduce ? undefined : { rotate: [12, 22, 12], y: [0, -16, 0] }} transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }} />
        <div className="absolute inset-x-0 top-[14%] mx-auto h-[56%] max-w-[560px]">
          {FAN.map((f, k) => (
            <motion.div
              key={f.id}
              className="absolute left-1/2 top-0 w-[46%]"
              style={{ zIndex: f.z }}
              initial={{ opacity: 0, y: 120, x: '-50%', rotate: 0 }}
              animate={{ opacity: 1, y: f.y, x: `calc(-50% + ${f.x})`, rotate: f.r }}
              transition={{ duration: 1.1, ease: EASE, delay: 0.25 + k * 0.12 }}
            >
              <motion.div
                animate={reduce ? undefined : { y: [0, k === 1 ? -10 : -6, 0] }}
                transition={{ duration: 5 + k, repeat: Infinity, ease: 'easeInOut' }}
                className="rounded-[6px] shadow-[0_30px_60px_-20px_rgb(0_0_0/0.45)]"
              >
                <TemplateThumb id={f.id} accent={c.accent} />
              </motion.div>
            </motion.div>
          ))}
        </div>
        <div className="absolute inset-x-12 bottom-14">
          <AnimatePresence mode="wait">
            <motion.p
              key={side}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6, ease: EASE, delay: 0.6 }}
              className="max-w-md text-[clamp(1.6rem,2.4vw,2.2rem)] font-bold leading-[1.1] tracking-[-0.03em] text-white"
            >
              {side}
            </motion.p>
          </AnimatePresence>
        </div>
      </motion.aside>
    </div>
  );
}
