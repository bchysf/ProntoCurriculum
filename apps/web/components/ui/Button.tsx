import Link from 'next/link';
import { cn } from '@/lib/cn';
import type { ComponentProps, ReactNode } from 'react';

type Variant = 'primary' | 'ink' | 'ghost' | 'soft' | 'outline';
type Size = 'sm' | 'md' | 'lg';

const base =
  'group/btn relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full font-bold tracking-[-0.01em] ' +
  'transition-[transform,background-color,color,box-shadow] duration-300 ease-[var(--ease-out-expo)] ' +
  'active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 select-none';

const variants: Record<Variant, string> = {
  primary: 'bg-cobalt text-white shadow-[0_8px_24px_-8px_rgb(47_69_255/0.7)] hover:bg-cobalt-deep hover:shadow-[0_14px_32px_-10px_rgb(47_69_255/0.8)]',
  ink: 'bg-ink text-white hover:bg-ink-2',
  ghost: 'text-ink hover:bg-cloud',
  soft: 'bg-cobalt-soft text-cobalt-deep hover:bg-[#dce1ff]',
  outline: 'border border-line bg-paper text-ink hover:border-ink/30',
};

const sizes: Record<Size, string> = {
  sm: 'h-9 px-4 text-[13px]',
  md: 'h-11 px-5 text-sm',
  lg: 'h-14 px-7 text-[15px]',
};

export function buttonClass(variant: Variant = 'primary', size: Size = 'md', className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

/** Label slides up and a copy slides in from below on hover. */
function Label({ children }: { children: ReactNode }) {
  return (
    <span className="relative inline-flex overflow-hidden">
      <span className="inline-flex items-center gap-2 whitespace-nowrap transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover/btn:-translate-y-full">{children}</span>
      <span aria-hidden className="absolute inset-0 inline-flex translate-y-full items-center gap-2 whitespace-nowrap transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover/btn:translate-y-0">
        {children}
      </span>
    </span>
  );
}

export function Button({
  variant, size, className, children, ...rest
}: ComponentProps<'button'> & { variant?: Variant; size?: Size }) {
  return (
    <button className={buttonClass(variant, size, className)} {...rest}>
      <Label>{children}</Label>
    </button>
  );
}

export function ButtonLink({
  variant, size, className, children, icon, ...rest
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size; icon?: ReactNode }) {
  return (
    <Link className={buttonClass(variant, size, className)} {...rest}>
      <Label>{children}</Label>
      {icon && <span className="transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover/btn:translate-x-0.5">{icon}</span>}
    </Link>
  );
}
