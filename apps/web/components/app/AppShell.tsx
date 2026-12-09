'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutGroup, motion } from 'motion/react';
import { Briefcase, FileText, KanbanSquare, LogOut, Mail, Plus, Settings, Target, UserRound } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { defineMessages, type RouteKey } from '@/lib/i18n';
import { useHref, useLocale, useT } from '@/lib/i18n/client';
import { LanguageSwitch } from '@/components/site/LanguageSwitch';
import { cn } from '@/lib/cn';
import { isUnlimited } from '@/lib/billing/limits';

const messages = defineMessages(
  {
    nav: { dashboard: 'Documenti', profile: 'Profilo', jobs: 'Offerte di lavoro', applications: 'Candidature', letters: 'Lettere', tailor: 'Adatta a un annuncio', account: 'Account' },
    short: { tailor: 'Adatta', jobs: 'Lavoro' } as Partial<Record<RouteKey, string>>,
    area: 'Area personale',
    site: 'ProntoCurriculum, sito',
    newCv: 'Nuovo CV',
    credits: 'Download disponibili',
    creditsSome: 'Ogni CV sbloccato resta tuo.',
    creditsNone: 'Sblocca un CV da 1,99 €.',
    unlimited: 'Illimitati',
    unlimitedText: 'Scarichi tutti i CV che vuoi.',
    you: 'Il tuo account',
    signOut: 'Esci',
  },
  {
    nav: { dashboard: 'Documents', profile: 'Profile', jobs: 'Jobs', applications: 'Applications', letters: 'Letters', tailor: 'Tailor to a job', account: 'Account' },
    short: { tailor: 'Tailor', jobs: 'Jobs' },
    area: 'Dashboard',
    site: 'ProntoCurriculum, website',
    newCv: 'New CV',
    credits: 'Downloads available',
    creditsSome: 'Every CV you unlock stays yours.',
    creditsNone: 'Unlock a CV for €1.99.',
    unlimited: 'Unlimited',
    unlimitedText: 'Download as many CVs as you like.',
    you: 'Your account',
    signOut: 'Sign out',
  },
);

const NAV = [
  { key: 'dashboard', icon: FileText },
  { key: 'profile', icon: UserRound },
  { key: 'jobs', icon: Briefcase },
  { key: 'applications', icon: KanbanSquare },
  { key: 'letters', icon: Mail },
  { key: 'tailor', icon: Target },
  { key: 'account', icon: Settings },
] as const;
// The phone bar has room for five: the account sits behind the avatar, letters stay a tap away in Documents.
const MOBILE = NAV.filter((n) => n.key !== 'account' && n.key !== 'letters');

export function AppShell({ name, email, credits, children }: { name: string; email: string; credits: number; children: React.ReactNode }) {
  const m = useT(messages);
  const to = useHref();
  const locale = useLocale();
  const path = usePathname();
  const active = (key: RouteKey) => {
    const h = to(key);
    return key === 'dashboard' ? path === h : path === h || path.startsWith(h + '/');
  };
  return (
    <div className="min-h-svh bg-cloud lg:grid lg:grid-cols-[264px_1fr]">
      {/* desktop sidebar */}
      <aside className="sticky top-0 hidden h-svh flex-col border-r border-line bg-white px-4 py-5 lg:flex">
        <Link href={to('home')} className="px-3" aria-label={m.site}><Logo /></Link>
        <Link href={to('create')} className="group mt-8 flex items-center justify-center gap-2 rounded-2xl bg-cobalt py-3 text-[14px] font-bold text-white shadow-[0_10px_24px_-10px_rgb(47_69_255/0.7)] transition hover:bg-cobalt-deep">
          <Plus size={17} className="transition-transform duration-500 group-hover:rotate-90" /> {m.newCv}
        </Link>
        <LayoutGroup id="side">
          <nav className="mt-6 space-y-1" aria-label={m.area}>
            {NAV.map(({ key, icon: Icon }) => (
              <Link key={key} href={to(key)} className={cn('relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-bold transition-colors', active(key) ? 'text-ink' : 'text-mute hover:text-ink')}>
                {active(key) && <motion.span layoutId="side-active" className="absolute inset-0 rounded-xl bg-cloud" transition={{ type: 'spring', stiffness: 450, damping: 36 }} />}
                <Icon size={18} className="relative" />
                <span className="relative">{m.nav[key]}</span>
              </Link>
            ))}
          </nav>
        </LayoutGroup>
        <div className="mt-auto space-y-3">
          <Link href={to('pricing')} className="block rounded-2xl bg-saffron-soft p-4">
            <p className="text-[12.5px] font-bold text-saffron-deep">{m.credits}</p>
            <p className="mt-1 text-3xl font-black tracking-tight">{isUnlimited(credits) ? m.unlimited : credits}</p>
            <p className="mt-1 text-[12.5px] text-ink-2">{isUnlimited(credits) ? m.unlimitedText : credits > 0 ? m.creditsSome : m.creditsNone}</p>
          </Link>
          <div className="px-2"><LanguageSwitch remember /></div>
          <div className="flex items-center gap-3 rounded-2xl px-2 py-2">
            <span className="grid size-9 flex-none place-items-center rounded-full bg-violet text-[13px] font-bold text-white">{(name || email).slice(0, 1).toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-bold">{name || m.you}</p>
              <p className="truncate text-[12px] text-mute">{email}</p>
            </div>
            <form action={to('signOut')} method="post">
              <button type="submit" className="grid size-9 place-items-center rounded-full text-mute hover:bg-cloud hover:text-ink" aria-label={m.signOut}><LogOut size={16} /></button>
            </form>
          </div>
        </div>
      </aside>

      {/* mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-white/90 px-4 backdrop-blur-xl lg:hidden">
        <Link href={to('home')} aria-label={m.site}><Logo /></Link>
        <div className="flex items-center gap-2">
          <Link href={to('create')} className="inline-flex items-center gap-1.5 rounded-full bg-cobalt px-3.5 py-2 text-[13px] font-bold text-white"><Plus size={15} /> {m.newCv}</Link>
          <Link href={to('account')} lang={locale} className={cn('grid size-9 place-items-center rounded-full text-[13px] font-bold text-white', active('account') ? 'bg-ink' : 'bg-violet')} aria-label={m.nav.account}>
            {(name || email).slice(0, 1).toUpperCase()}
          </Link>
        </div>
      </header>

      <main className="min-w-0 px-4 pb-28 pt-8 sm:px-8 lg:px-12 lg:pb-16 lg:pt-12">{children}</main>

      {/* mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden" aria-label={m.area}>
        {MOBILE.map(({ key, icon: Icon }) => (
          <Link key={key} href={to(key)} className={cn('flex flex-col items-center gap-1 py-2.5 text-[10.5px] font-bold', active(key) ? 'text-cobalt' : 'text-mute')}>
            <Icon size={19} />{m.short[key] ?? m.nav[key]}
          </Link>
        ))}
      </nav>
    </div>
  );
}
