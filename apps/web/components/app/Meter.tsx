'use client';

import { motion } from 'motion/react';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;

export type MeterTone = 'cobalt' | 'teal' | 'coral' | 'violet' | 'saffron' | 'ink';
const BAR: Record<MeterTone, string> = { cobalt: 'bg-cobalt', teal: 'bg-teal', coral: 'bg-coral', violet: 'bg-violet', saffron: 'bg-saffron', ink: 'bg-ink' };

/** A score as a figure over a thin bar: the dashboard's one way to show a
    percentage (no rings). `size` sets the figure. */
export function Meter({ value, label, tone = 'cobalt', size = 'md', className, delay = 0 }: {
  value: number; label?: string; tone?: MeterTone; size?: 'sm' | 'md' | 'lg'; className?: string; delay?: number;
}) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={cn(size === 'lg' ? 'w-28' : size === 'md' ? 'w-24' : 'w-[88px]', 'flex-none', className)}>
      <p className="flex items-baseline justify-between gap-2">
        {label && <span className="truncate text-[12px] text-mute">{label}</span>}
        <span className={cn('font-bold tabular-nums tracking-[-0.02em] text-ink', size === 'lg' ? 'text-[34px] leading-none' : size === 'md' ? 'text-[22px] leading-none' : 'text-[15px]')}>
          {v}<span className={cn('text-mute', size === 'lg' ? 'text-[16px]' : 'text-[0.6em]')}>%</span>
        </span>
      </p>
      <div className={cn('overflow-hidden rounded-full bg-line', size === 'sm' ? 'mt-1.5 h-[3px]' : 'mt-2 h-1')}>
        <motion.div className={cn('h-full rounded-full', BAR[tone])} initial={{ width: 0 }} animate={{ width: `${v}%` }} transition={{ duration: 1, ease: EASE, delay }} />
      </div>
    </div>
  );
}
