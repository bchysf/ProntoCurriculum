'use client';

import {
  motion, useScroll, useTransform, useSpring, useReducedMotion, useInView, animate,
  type MotionValue,
} from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Moves children at a different speed than the page. `speed` is the travel
 *  in px across the element's time on screen (negative = moves up). */
export function Parallax({ children, speed = -80, className }: { children: ReactNode; speed?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [-speed / 2, speed / 2]);
  return (
    <motion.div ref={ref} style={{ y }} className={className}>
      {children}
    </motion.div>
  );
}

/** A tall section whose content sticks to the viewport while its scroll
 *  progress (0 → 1) drives the scene. `length` is in viewport heights. */
export function PinnedScene({
  length = 3,
  className,
  children,
}: {
  length?: number;
  className?: string;
  children: (progress: MotionValue<number>) => ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.4 });
  return (
    <section ref={ref} style={{ height: `${length * 100}svh` }} className="relative">
      <div className={`sticky top-0 h-svh overflow-hidden ${className ?? ''}`}>{children(progress)}</div>
    </section>
  );
}

/** Counts up to `to` once it scrolls into view. */
export function Counter({ to, duration = 1.6, format = (n: number) => Math.round(n).toLocaleString('it-IT'), className }: {
  to: number; duration?: number; format?: (n: number) => string; className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const c = animate(0, to, { duration, ease: [0.16, 1, 0.3, 1], onUpdate: setValue });
    return () => c.stop();
  }, [inView, to, duration]);
  return <span ref={ref} className={className}>{format(value)}</span>;
}

/** Thin progress bar fixed to the top of the viewport. */
export function ScrollProgress({ className }: { className?: string }) {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 40 });
  return <motion.div style={{ scaleX }} className={`fixed inset-x-0 top-0 z-[60] h-[3px] origin-left ${className ?? ''}`} />;
}
