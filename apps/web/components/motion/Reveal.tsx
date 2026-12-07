'use client';

import { motion, useReducedMotion, type Variants } from 'motion/react';
import type { ReactNode } from 'react';

const EASE = [0.16, 1, 0.3, 1] as const;

type From = 'up' | 'down' | 'left' | 'right' | 'scale' | 'blur';

const offset: Record<From, Record<string, number | string>> = {
  up: { y: 40 },
  down: { y: -40 },
  left: { x: 48 },
  right: { x: -48 },
  scale: { scale: 0.92 },
  blur: { filter: 'blur(12px)', y: 16 },
};

/** Fades + moves its children in when they scroll into view. Children that
 *  are <RevealItem> stagger one after another. */
export function Reveal({
  children,
  from = 'up',
  delay = 0,
  stagger = 0.08,
  amount = 0.3,
  className,
  as = 'div',
}: {
  children: ReactNode;
  from?: From;
  delay?: number;
  stagger?: number;
  amount?: number;
  className?: string;
  as?: 'div' | 'section' | 'ul' | 'li' | 'span' | 'h1' | 'h2' | 'p';
}) {
  const reduce = useReducedMotion();
  const variants: Variants = {
    hidden: reduce ? { opacity: 0 } : { opacity: 0, ...offset[from] },
    show: {
      opacity: 1, x: 0, y: 0, scale: 1, filter: 'blur(0px)',
      transition: { duration: 0.9, ease: EASE, delay, staggerChildren: stagger },
    },
  };
  const Tag = motion[as];
  return (
    <Tag className={className} variants={variants} initial="hidden" whileInView="show" viewport={{ once: true, amount }}>
      {children}
    </Tag>
  );
}

export function RevealItem({ children, className, from = 'up' }: { children: ReactNode; className?: string; from?: From }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={{
        hidden: reduce ? { opacity: 0 } : { opacity: 0, ...offset[from] },
        show: { opacity: 1, x: 0, y: 0, scale: 1, filter: 'blur(0px)', transition: { duration: 0.8, ease: EASE } },
      }}
    >
      {children}
    </motion.div>
  );
}

/** Splits a heading into words that rise in one after another. */
export function RevealText({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  const words = text.split(' ');
  return (
    <motion.span
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.5 }}
      transition={{ staggerChildren: 0.06, delayChildren: delay }}
      aria-label={text}
    >
      {words.map((w, i) => (
        <span key={i} className="inline-block overflow-hidden pb-[0.12em] -mb-[0.12em] align-bottom" aria-hidden>
          <motion.span
            className="inline-block"
            variants={{
              hidden: reduce ? { opacity: 0 } : { y: '110%' },
              show: { y: '0%', opacity: 1, transition: { duration: 0.9, ease: EASE } },
            }}
          >
            {w}
            {i < words.length - 1 ? ' ' : ''}
          </motion.span>
        </span>
      ))}
    </motion.span>
  );
}
