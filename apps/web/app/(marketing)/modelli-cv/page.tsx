import type { Metadata } from 'next';
import { PageTransition } from '@/components/motion/PageTransition';
import { RevealText, Reveal } from '@/components/motion/Reveal';
import { Gallery } from '@/components/marketing/Gallery';
import { FinalCta } from '@/components/marketing/Sections';
import { DOC_FONTS_HREF } from '@/templates/tokens';

export const metadata: Metadata = {
  title: 'Modelli di curriculum vitae da scaricare in PDF',
  description:
    'Dodici modelli di CV in italiano: a una o due colonne, con o senza foto, Europass e formato per concorsi pubblici. Cambi modello quando vuoi, il contenuto resta.',
  alternates: { canonical: '/modelli-cv' },
};

export default async function ModelliPage({ searchParams }: { searchParams: Promise<{ filtro?: string }> }) {
  const { filtro = 'tutti' } = await searchParams;
  return (
    <PageTransition>
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      <main>
        <section className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full bg-cobalt-soft" />
          <div aria-hidden className="pointer-events-none absolute right-[18%] top-48 size-24 rotate-12 rounded-3xl bg-saffron" />
          <div aria-hidden className="pointer-events-none absolute right-[6%] top-[22rem] size-14 rounded-full bg-coral" />
          <div className="relative mx-auto max-w-7xl px-6 pb-16 pt-40 md:pt-48">
            <h1 className="max-w-4xl text-[clamp(2.8rem,7vw,6rem)] font-bold leading-[0.95] tracking-[-0.045em]">
              <RevealText text="Modelli di curriculum per ogni candidatura." />
            </h1>
            <Reveal delay={0.3}>
              <p className="mt-8 max-w-xl font-body text-lg leading-relaxed text-mute">
                Dodici modelli pensati per il mercato italiano. Scegli quello che ti somiglia: puoi cambiarlo in qualsiasi momento senza riscrivere nulla.
              </p>
            </Reveal>
          </div>
        </section>
        <section className="mx-auto max-w-7xl px-6 pb-32">
          <Gallery initial={filtro} />
        </section>
        <FinalCta />
      </main>
    </PageTransition>
  );
}
