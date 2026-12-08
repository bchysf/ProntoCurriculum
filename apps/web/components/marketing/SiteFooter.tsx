import Link from 'next/link';
import { Suspense } from 'react';
import { Logo } from '@/components/ui/Logo';
import { LanguageSwitch } from '@/components/site/LanguageSwitch';
import { href, type Locale } from '@/lib/i18n';
import { templatesHref } from './filters';
import { footerMessages } from './messages';

export function SiteFooter({ locale }: { locale: Locale }) {
  const m = footerMessages[locale];
  return (
    <footer className="relative overflow-hidden bg-ink text-white">
      <div className="mx-auto grid max-w-7xl gap-12 px-6 pb-12 pt-20 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo mono className="text-white" />
          <p className="mt-5 max-w-xs font-body text-[15px] leading-relaxed text-white/60">
            {m.tagline}
          </p>
        </div>
        {m.cols.map((c) => (
          <div key={c.title}>
            <h2 className="text-sm font-bold text-white/50">{c.title}</h2>
            <ul className="mt-4 space-y-2.5">
              {c.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.to === 'templates' ? templatesHref(locale, l.filter) : href(l.to, locale)} className="text-[15px] text-white/85 transition-colors hover:text-saffron">{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-white/10 px-6 py-6 text-[13px] text-white/45">
        <span>&copy; {new Date().getFullYear()} ProntoCurriculum.it</span>
        <Suspense fallback={null}><LanguageSwitch tone="dark" /></Suspense>
        <span>{m.bottom}</span>
      </div>
      {/* Oversized wordmark that peeks out at the bottom edge. */}
      <div aria-hidden className="pointer-events-none select-none px-4 text-center text-[19vw] font-black leading-[0.75] tracking-[-0.06em] text-white/[0.04]">
        Pronto
      </div>
    </footer>
  );
}
