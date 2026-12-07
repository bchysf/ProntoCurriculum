import Link from 'next/link';
import { Logo } from '@/components/ui/Logo';

const COLS = [
  { title: 'Prodotto', links: [['Modelli di CV', '/modelli-cv'], ['Prezzi', '/prezzi'], ['Crea il tuo CV', '/crea-cv'], ['Accedi', '/accedi']] },
  { title: 'Formati', links: [['CV Europass', '/modelli-cv?filtro=europass'], ['CV per concorsi pubblici', '/modelli-cv?filtro=europass'], ['CV senza foto', '/modelli-cv?filtro=senza-foto'], ['CV a due colonne', '/modelli-cv?filtro=due-colonne']] },
  { title: 'Legale', links: [['Privacy', '/privacy'], ['Termini', '/termini'], ['Cookie', '/cookie']] },
] as const;

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-ink text-white">
      <div className="mx-auto grid max-w-7xl gap-12 px-6 pb-12 pt-20 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo mono className="text-white" />
          <p className="mt-5 max-w-xs font-body text-[15px] leading-relaxed text-white/60">
            Curriculum professionali in italiano, pronti per essere inviati. Fatto a Milano.
          </p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <h2 className="text-sm font-bold text-white/50">{c.title}</h2>
            <ul className="mt-4 space-y-2.5">
              {c.links.map(([label, href]) => (
                <li key={label}><Link href={href} className="text-[15px] text-white/85 transition-colors hover:text-saffron">{label}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-white/10 px-6 py-6 text-[13px] text-white/45">
        <span>&copy; {new Date().getFullYear()} ProntoCurriculum.it</span>
        <span>Pagamenti sicuri con Stripe. Nessun abbonamento.</span>
      </div>
      {/* Oversized wordmark that peeks out at the bottom edge. */}
      <div aria-hidden className="pointer-events-none select-none px-4 text-center text-[19vw] font-black leading-[0.75] tracking-[-0.06em] text-white/[0.04]">
        Pronto
      </div>
    </footer>
  );
}
