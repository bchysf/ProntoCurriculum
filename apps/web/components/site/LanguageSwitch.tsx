'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { LOCALES, switchLocalePath, type Locale } from '@/lib/i18n';
import { useLocale } from '@/lib/i18n/client';
import { cn } from '@/lib/cn';

const NAMES: Record<Locale, { short: string; long: string }> = {
  it: { short: 'IT', long: 'Italiano' },
  en: { short: 'EN', long: 'English' },
};

/** Same page in the other language. A plain link: the two sites have their
 *  own root layouts, so crossing over is a full page load anyway. Signed-in
 *  pages also remember the choice on the account. */
export function LanguageSwitch({ className, tone = 'light', remember = false }: { className?: string; tone?: 'light' | 'dark'; remember?: boolean }) {
  const locale = useLocale();
  const path = usePathname();
  const query = useSearchParams()?.toString();
  return (
    <nav aria-label="Language" className={cn('inline-flex items-center rounded-full p-1 text-[12.5px] font-bold', tone === 'dark' ? 'bg-white/10' : 'bg-cloud', className)}>
      {LOCALES.map((l) => {
        const here = l === locale;
        const target = switchLocalePath(path, l) + (query && !switchLocalePath(path, l).includes('?') ? `?${query}` : '');
        return (
          <a
            key={l}
            href={here ? undefined : target}
            hrefLang={l}
            lang={l}
            aria-current={here ? 'true' : undefined}
            title={NAMES[l].long}
            onClick={remember && !here ? () => { void fetch('/api/me', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ locale: l }), keepalive: true }).catch(() => {}); } : undefined}
            className={cn(
              'rounded-full px-2.5 py-1 transition-colors',
              here ? (tone === 'dark' ? 'bg-white text-ink' : 'bg-white text-ink shadow-card') : tone === 'dark' ? 'text-white/70 hover:text-white' : 'text-mute hover:text-ink',
            )}
          >
            {NAMES[l].short}
          </a>
        );
      })}
    </nav>
  );
}
