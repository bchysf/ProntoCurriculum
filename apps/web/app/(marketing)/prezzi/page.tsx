import type { Metadata } from 'next';
import { Check } from 'lucide-react';
import { PageTransition } from '@/components/motion/PageTransition';
import { Reveal, RevealItem, RevealText } from '@/components/motion/Reveal';
import { Plan, Faq, FinalCta } from '@/components/marketing/Sections';

export const metadata: Metadata = {
  title: 'Prezzi',
  description:
    'Crei e modifichi il CV gratis, il primo download è incluso. Poi 1,99 euro per un CV o 4,99 euro per tre, con pagamento unico. Nessun abbonamento.',
  alternates: { canonical: '/prezzi' },
};

const FREE = [
  'Tutti i dodici modelli, gli otto colori e i sei caratteri',
  'Editor completo con anteprima in tempo reale',
  'Importazione da PDF, Word e LinkedIn',
  'Controllo di leggibilità e suggerimenti di scrittura',
  'Adattamento del CV a un annuncio',
  'Lettere di presentazione e bacheca candidature',
  'Esportazione e cancellazione dei tuoi dati',
  'Il primo download in PDF e Word',
];

const STEPS = [
  ['Prepari il CV', 'Scrivi o importa, scegli modello e colore. Tutto salvato in automatico.'],
  ['Scarichi', 'Il primo CV è incluso. Dal secondo scegli se sbloccarne uno o tre.'],
  ['Lo aggiorni quando vuoi', 'Un CV sbloccato resta tuo: lo modifichi e lo riscarichi senza costi aggiuntivi.'],
] as const;

const PAY_FAQ = [
  ['Cosa significa “sbloccare” un CV?', 'Quando scarichi un CV per la prima volta usi un credito. Da quel momento quel CV si può modificare e riscaricare in PDF o Word quante volte vuoi.'],
  ['Il pacchetto da tre scade?', 'No. I crediti restano sul tuo account finché non li usi.'],
  ['Come posso pagare?', 'Con carta di credito o debito tramite Stripe. Non salviamo i dati della carta.'],
  ['Posso avere la fattura o la ricevuta?', 'Stripe invia la ricevuta all’indirizzo email indicato durante il pagamento.'],
  ['E se il PDF non mi convince?', 'Puoi vedere l’anteprima completa prima di pagare: il PDF è identico a quello che vedi nell’editor. Per qualsiasi problema scrivici e lo risolviamo.'],
] as const;

export default function PrezziPage() {
  return (
    <PageTransition>
      <main>
        <section className="relative overflow-hidden bg-cloud">
          <div aria-hidden className="pointer-events-none absolute -left-24 top-28 size-64 rounded-full bg-saffron-soft" />
          <div aria-hidden className="pointer-events-none absolute -right-16 top-56 size-40 rotate-12 rounded-[2.5rem] bg-teal-soft" />
          <div className="relative mx-auto max-w-7xl px-6 pb-28 pt-40 md:pt-48">
            <h1 className="mx-auto max-w-4xl text-center text-[clamp(2.8rem,7vw,6rem)] font-bold leading-[0.95] tracking-[-0.045em]">
              <RevealText text="Paghi un CV, non un abbonamento." />
            </h1>
            <Reveal delay={0.3}>
              <p className="mx-auto mt-8 max-w-xl text-center font-body text-lg leading-relaxed text-mute">
                Crei, modifichi e provi tutti i modelli senza pagare. Il primo download è incluso con la registrazione.
              </p>
            </Reveal>
            <Reveal className="mt-16 grid gap-5 md:grid-cols-3" stagger={0.1} delay={0.2}>
              <RevealItem><Plan name="Primo CV" price="0" note="incluso con la registrazione" items={['1 download PDF e Word', 'Tutti i modelli e colori', 'Controllo di leggibilità']} /></RevealItem>
              <RevealItem><Plan name="Un CV" price="1,99" note="pagamento unico" items={['Download illimitati di quel CV', 'Modifiche successive incluse', 'PDF e Word']} highlight /></RevealItem>
              <RevealItem><Plan name="Tre CV" price="4,99" note="pagamento unico" items={['Tre CV diversi', 'Ideale per adattarli agli annunci', 'Nessuna scadenza']} /></RevealItem>
            </Reveal>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-28 md:py-36">
          <div className="grid gap-14 md:grid-cols-[0.9fr_1.1fr]">
            <h2 className="text-[clamp(2.2rem,4.6vw,3.8rem)] font-bold leading-[1] tracking-[-0.04em]">
              <RevealText text="Sempre gratis, anche senza pagare nulla." />
            </h2>
            <Reveal className="grid gap-x-8 gap-y-5 sm:grid-cols-2" stagger={0.05}>
              {FREE.map((f) => (
                <RevealItem key={f}>
                  <p className="flex items-start gap-3 font-body text-[16px] leading-snug text-ink-2">
                    <span className="mt-0.5 grid size-6 flex-none place-items-center rounded-full bg-teal-soft text-teal-deep"><Check size={14} strokeWidth={3} /></span>
                    {f}
                  </p>
                </RevealItem>
              ))}
            </Reveal>
          </div>

          <Reveal className="mt-28 grid gap-5 md:grid-cols-3" stagger={0.12}>
            {STEPS.map(([t, d], i) => (
              <RevealItem key={t}>
                <div className="relative h-full overflow-hidden rounded-3xl bg-ink p-8 text-white">
                  <span aria-hidden className="absolute -right-3 -top-8 text-[9rem] font-black leading-none tracking-[-0.06em] text-white/[0.07]">{i + 1}</span>
                  <span className={`block h-1.5 w-12 rounded-full ${['bg-cobalt', 'bg-saffron', 'bg-teal'][i]}`} />
                  <h3 className="mt-8 text-2xl font-bold tracking-[-0.02em]">{t}</h3>
                  <p className="mt-3 font-body text-[15px] leading-relaxed text-white/65">{d}</p>
                </div>
              </RevealItem>
            ))}
          </Reveal>
        </section>

        <div className="bg-cloud">
          <Faq items={PAY_FAQ} title="Pagamenti" />
        </div>
        <FinalCta />
      </main>
    </PageTransition>
  );
}
