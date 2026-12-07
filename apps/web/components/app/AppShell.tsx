'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutGroup, motion } from 'motion/react';
import { FileText, KanbanSquare, LogOut, Mail, Plus, Target, UserRound } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { cn } from '@/lib/cn';

const NAV = [
  { href: '/area-personale', label: 'Documenti', icon: FileText },
  { href: '/area-personale/candidature', label: 'Candidature', icon: KanbanSquare },
  { href: '/area-personale/lettere', label: 'Lettere', icon: Mail },
  { href: '/area-personale/adatta', label: 'Adatta a un annuncio', short: 'Adatta', icon: Target },
  { href: '/area-personale/account', label: 'Account', icon: UserRound },
] as const;

export function AppShell({ name, email, credits, children }: { name: string; email: string; credits: number; children: React.ReactNode }) {
  const path = usePathname();
  const active = (href: string) => (href === '/area-personale' ? path === href : path.startsWith(href));
  return (
    <div className="min-h-svh bg-cloud lg:grid lg:grid-cols-[264px_1fr]">
      {/* desktop sidebar */}
      <aside className="sticky top-0 hidden h-svh flex-col border-r border-line bg-white px-4 py-5 lg:flex">
        <Link href="/" className="px-3" aria-label="ProntoCurriculum, sito"><Logo /></Link>
        <Link href="/crea-cv" className="group mt-8 flex items-center justify-center gap-2 rounded-2xl bg-cobalt py-3 text-[14px] font-bold text-white shadow-[0_10px_24px_-10px_rgb(47_69_255/0.7)] transition hover:bg-cobalt-deep">
          <Plus size={17} className="transition-transform duration-500 group-hover:rotate-90" /> Nuovo CV
        </Link>
        <LayoutGroup id="side">
          <nav className="mt-6 space-y-1" aria-label="Area personale">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className={cn('relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-bold transition-colors', active(href) ? 'text-ink' : 'text-mute hover:text-ink')}>
                {active(href) && <motion.span layoutId="side-active" className="absolute inset-0 rounded-xl bg-cloud" transition={{ type: 'spring', stiffness: 450, damping: 36 }} />}
                <Icon size={18} className="relative" />
                <span className="relative">{label}</span>
              </Link>
            ))}
          </nav>
        </LayoutGroup>
        <div className="mt-auto space-y-3">
          <Link href="/prezzi" className="block rounded-2xl bg-saffron-soft p-4">
            <p className="text-[12.5px] font-bold text-saffron-deep">Download disponibili</p>
            <p className="mt-1 text-3xl font-black tracking-tight">{credits}</p>
            <p className="mt-1 text-[12.5px] text-ink-2">{credits > 0 ? 'Ogni CV sbloccato resta tuo.' : 'Sblocca un CV da 1,99 €.'}</p>
          </Link>
          <div className="flex items-center gap-3 rounded-2xl px-2 py-2">
            <span className="grid size-9 flex-none place-items-center rounded-full bg-violet text-[13px] font-bold text-white">{(name || email).slice(0, 1).toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-bold">{name || 'Il tuo account'}</p>
              <p className="truncate text-[12px] text-mute">{email}</p>
            </div>
            <form action="/auth/esci" method="post">
              <button type="submit" className="grid size-9 place-items-center rounded-full text-mute hover:bg-cloud hover:text-ink" aria-label="Esci"><LogOut size={16} /></button>
            </form>
          </div>
        </div>
      </aside>

      {/* mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-white/90 px-4 backdrop-blur-xl lg:hidden">
        <Link href="/" aria-label="ProntoCurriculum, sito"><Logo /></Link>
        <Link href="/crea-cv" className="inline-flex items-center gap-1.5 rounded-full bg-cobalt px-3.5 py-2 text-[13px] font-bold text-white"><Plus size={15} /> Nuovo CV</Link>
      </header>

      <main className="min-w-0 px-4 pb-28 pt-8 sm:px-8 lg:px-12 lg:pb-16 lg:pt-12">{children}</main>

      {/* mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden" aria-label="Area personale">
        {NAV.map(({ href, label, icon: Icon, ...rest }) => (
          <Link key={href} href={href} className={cn('flex flex-col items-center gap-1 py-2.5 text-[10.5px] font-bold', active(href) ? 'text-cobalt' : 'text-mute')}>
            <Icon size={19} />{'short' in rest ? rest.short : label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
