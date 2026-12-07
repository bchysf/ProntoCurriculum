import { cn } from '@/lib/cn';

/** Wordmark: a folded sheet in four accent colours next to the name. */
export function Logo({ className, mono = false }: { className?: string; mono?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 font-sans text-[19px] font-bold tracking-[-0.03em]', className)}>
      <svg width="26" height="30" viewBox="0 0 26 30" aria-hidden>
        <path d="M2 4a4 4 0 0 1 4-4h11l9 9v17a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z" fill={mono ? 'currentColor' : 'var(--color-cobalt)'} />
        <path d="M17 0l9 9h-6a3 3 0 0 1-3-3z" fill={mono ? 'currentColor' : 'var(--color-saffron)'} opacity={mono ? 0.5 : 1} />
        <rect x="7" y="13" width="12" height="2.6" rx="1.3" fill="#fff" />
        <rect x="7" y="18.5" width="8" height="2.6" rx="1.3" fill={mono ? '#fff' : 'var(--color-coral)'} />
        <rect x="7" y="24" width="10" height="2.6" rx="1.3" fill={mono ? '#fff' : 'var(--color-teal)'} />
      </svg>
      <span>
        Pronto<span className={mono ? '' : 'text-cobalt'}>Curriculum</span>
      </span>
    </span>
  );
}
