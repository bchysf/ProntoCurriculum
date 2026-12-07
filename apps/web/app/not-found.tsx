import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';

export default function NotFound() {
  return (
    <main className="relative flex min-h-svh flex-col overflow-hidden bg-cloud px-6 py-6">
      <Link href="/" aria-label="ProntoCurriculum, pagina iniziale" className="relative z-10 w-fit"><Logo /></Link>
      <div aria-hidden className="pointer-events-none absolute -right-24 top-24 size-80 rounded-full bg-cobalt-soft" />
      <div aria-hidden className="pointer-events-none absolute bottom-16 left-[12%] size-28 rotate-12 rounded-[2rem] bg-saffron" />
      <div aria-hidden className="pointer-events-none absolute right-[22%] top-[58%] size-14 rounded-full bg-coral" />
      <div className="relative z-10 m-auto max-w-2xl py-20 text-center">
        <p className="text-[clamp(6rem,20vw,12rem)] font-black leading-none tracking-[-0.07em] text-ink">404</p>
        <h1 className="mt-4 text-[clamp(1.8rem,4vw,2.8rem)] font-bold leading-tight tracking-[-0.03em]">Questa pagina non c’è.</h1>
        <p className="mx-auto mt-4 max-w-md font-body text-[17px] leading-relaxed text-mute">Il link potrebbe essere vecchio o scritto male. Da qui puoi tornare all’inizio o aprire i tuoi documenti.</p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link href="/" className="inline-flex items-center gap-2 rounded-full bg-cobalt px-6 py-3.5 text-[15px] font-bold text-white hover:bg-cobalt-deep">Pagina iniziale <ArrowRight size={16} /></Link>
          <Link href="/area-personale" className="inline-flex items-center rounded-full bg-white px-6 py-3.5 text-[15px] font-bold text-ink shadow-card hover:shadow-lift">Area personale</Link>
        </div>
      </div>
    </main>
  );
}
