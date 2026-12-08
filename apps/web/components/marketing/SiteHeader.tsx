'use client';

import Link from 'next/link';
import { Suspense, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { ButtonLink } from '@/components/ui/Button';
import { LanguageSwitch } from '@/components/site/LanguageSwitch';
import { cn } from '@/lib/cn';
import { useHref, useLocale, useT } from '@/lib/i18n/client';
import { HOW_ANCHOR, headerMessages } from './messages';

/** Transparent over the hero, solid once you scroll, tucks away while
 *  scrolling down and returns as soon as you scroll up. */
export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const { scrollY } = useScroll();
  const [solid, setSolid] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const m = useT(headerMessages);
  const to = useHref();
  const locale = useLocale();
  const NAV = [
    { href: to('templates'), label: m.templates },
    { href: `${to('home')}#${HOW_ANCHOR[locale]}`, label: m.how },
    { href: to('pricing'), label: m.pricing },
  ];

  useMotionValueEvent(scrollY, 'change', (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setSolid(y > 12);
    setHidden(y > 240 && y > prev && !open);
  });

  return (
    <>
      <motion.header
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: hidden ? -96 : 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5"
      >
        <div
          className={cn(
            'mx-auto flex h-16 max-w-7xl items-center justify-between rounded-full pl-5 pr-2.5 transition-[background-color,box-shadow,backdrop-filter] duration-500',
            solid ? 'bg-white/80 shadow-card backdrop-blur-xl' : 'bg-transparent',
          )}
        >
          <Link href={to('home')} aria-label={m.homeLabel}><Logo /></Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label={m.navLabel}>
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="group relative rounded-full px-4 py-2 text-[14px] font-medium text-ink-2 transition-colors hover:text-ink">
                {n.label}
                <span className="absolute inset-x-4 bottom-1 h-[2px] origin-left scale-x-0 rounded-full bg-cobalt transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:scale-x-100" />
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Suspense fallback={null}><LanguageSwitch className="hidden md:inline-flex" /></Suspense>
            {signedIn ? (
              <ButtonLink href={to('dashboard')} variant="ink" size="sm" className="hidden sm:inline-flex">{m.dashboard}</ButtonLink>
            ) : (
              <>
                <Link href={to('login')} className="hidden rounded-full px-4 py-2 text-[14px] font-medium text-ink-2 hover:text-ink sm:block">{m.login}</Link>
                <ButtonLink href={to('create')} size="sm" className="hidden sm:inline-flex" icon={<ArrowRight size={15} />}>{m.create}</ButtonLink>
              </>
            )}
            <button
              className="grid size-11 place-items-center rounded-full text-ink hover:bg-cloud md:hidden"
              aria-label={open ? m.closeMenu : m.openMenu}
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
            >
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </motion.header>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-40 flex flex-col bg-paper px-6 pb-10 pt-28 md:hidden"
            initial={{ clipPath: 'circle(0% at 92% 6%)' }}
            animate={{ clipPath: 'circle(150% at 92% 6%)' }}
            exit={{ clipPath: 'circle(0% at 92% 6%)' }}
            transition={{ duration: 0.7, ease: [0.76, 0, 0.24, 1] }}
          >
            <nav className="flex flex-col gap-1" aria-label={m.mobileNavLabel}>
              {[...NAV, { href: signedIn ? to('dashboard') : to('login'), label: signedIn ? m.dashboard : m.login }].map((n, i) => (
                <motion.div key={n.href} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 + i * 0.06, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
                  <Link href={n.href} onClick={() => setOpen(false)} className="block py-3 text-4xl font-bold tracking-tight">{n.label}</Link>
                </motion.div>
              ))}
            </nav>
            <div className="mt-auto">
              <Suspense fallback={null}><LanguageSwitch className="mb-5" /></Suspense>
              <ButtonLink href={to('create')} size="lg" className="w-full" onClick={() => setOpen(false)}>{m.create}</ButtonLink>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
