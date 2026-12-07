'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useScroll, useTransform, useReducedMotion } from 'motion/react';
import { ArrowRight, ArrowUpRight, FileUp, Globe2, Landmark, ListChecks, Mail, ScanSearch, Plus } from 'lucide-react';
import { Reveal, RevealItem, RevealText } from '@/components/motion/Reveal';
import { Counter } from '@/components/motion/Scroll';
import { ButtonLink } from '@/components/ui/Button';
import { Magnetic } from '@/components/motion/Magnetic';
import { TemplateThumb } from '@/components/cv/TemplateThumb';
import { TEMPLATES } from '@/templates/registry';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;

/* ── Facts strip: true statements only, no invented user counts ─────────── */
const FACTS = ['12 modelli', '8 colori', '6 lingue', 'PDF e Word', 'Europass', 'Formato PA', 'Nessun abbonamento', 'Dati in Europa'];

export function FactsMarquee() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const x = useTransform(scrollYProgress, [0, 1], ['0%', '-30%']);
  const reduce = useReducedMotion();
  return (
    <div ref={ref} className="relative -rotate-[1.5deg] overflow-hidden border-y border-ink bg-saffron py-5">
      <motion.div style={{ x: reduce ? 0 : x }} className="flex w-max gap-10 whitespace-nowrap text-[clamp(1.4rem,3vw,2.4rem)] font-bold tracking-tight">
        {[...FACTS, ...FACTS, ...FACTS].map((f, i) => (
          <span key={i} className="flex items-center gap-10">
            {f}
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden><path d="M11 0l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="currentColor" /></svg>
          </span>
        ))}
      </motion.div>
    </div>
  );
}

/* ── Templates: two rows drifting in opposite directions ───────────────── */
export function TemplateShowcase() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const reduce = useReducedMotion();
  const a = useTransform(scrollYProgress, [0, 1], reduce ? ['0%', '0%'] : ['4%', '-28%']);
  const b = useTransform(scrollYProgress, [0, 1], reduce ? ['-20%', '-20%'] : ['-30%', '2%']);
  const row1 = TEMPLATES.slice(0, 6);
  const row2 = TEMPLATES.slice(6);
  return (
    <section ref={ref} className="overflow-hidden py-28 md:py-40">
      <div className="mx-auto mb-16 flex max-w-7xl flex-wrap items-end justify-between gap-6 px-6">
        <h2 className="max-w-3xl text-[clamp(2.4rem,5.6vw,4.8rem)] font-bold leading-[1] tracking-[-0.04em]">
          <RevealText text="Dodici modelli, nessuno uguale all'altro." />
        </h2>
        <Reveal delay={0.2}><ButtonLink href="/modelli-cv" variant="outline" size="lg" icon={<ArrowRight size={18} />}>Tutti i modelli</ButtonLink></Reveal>
      </div>
      <div className="space-y-8">
        {[{ row: row1, x: a }, { row: row2, x: b }].map(({ row, x }, r) => (
          <motion.div key={r} style={{ x }} className="flex w-max gap-8 px-6">
            {row.map((t) => (
              <Link key={t.id} href={`/crea-cv?modello=${t.id}`} className="group relative w-[260px] flex-none md:w-[300px]">
                <motion.div whileHover={{ y: -12, rotate: r ? 1.5 : -1.5 }} transition={{ type: 'spring', stiffness: 300, damping: 22 }}>
                  <TemplateThumb id={t.id} className="shadow-paper transition-shadow duration-500 group-hover:shadow-lift" />
                </motion.div>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-lg font-bold">{t.name}</span>
                  <span className="flex items-center gap-1 text-[13px] font-bold text-cobalt opacity-0 transition-opacity group-hover:opacity-100">Usa <ArrowUpRight size={15} /></span>
                </div>
              </Link>
            ))}
          </motion.div>
        ))}
      </div>
    </section>
  );
}

/* ── Features: colourful bento ─────────────────────────────────────────── */
const FEATURES = [
  { icon: FileUp, title: 'Importa il tuo CV', body: 'PDF, Word o profilo LinkedIn: in pochi secondi ritrovi tutto nei campi giusti.', color: 'cobalt', span: 'md:col-span-2' },
  { icon: ScanSearch, title: 'Controllo di leggibilità', body: 'Ti segnaliamo date mancanti, frasi vaghe e risultati senza numeri.', color: 'coral', span: '' },
  { icon: Globe2, title: 'Sei lingue', body: 'Italiano, inglese, francese, tedesco, spagnolo e portoghese, con le convenzioni di ogni paese.', color: 'teal', span: '' },
  { icon: Landmark, title: 'Europass e concorsi', body: 'Il formato europeo e la versione per la pubblica amministrazione, con la dichiarazione ai sensi del D.P.R. 445/2000.', color: 'violet', span: 'md:col-span-2' },
  { icon: Mail, title: 'Lettera di presentazione', body: 'Una bozza scritta a partire dal tuo CV e dall’annuncio, da rifinire con parole tue.', color: 'saffron', span: '' },
  { icon: ListChecks, title: 'Le tue candidature', body: 'Una bacheca per sapere dove hai inviato quale CV e a che punto sei.', color: 'ink', span: 'md:col-span-2' },
] as const;

// Literal class names so Tailwind can see them.
const TONE: Record<(typeof FEATURES)[number]['color'], { card: string; icon: string; blob: string }> = {
  cobalt: { card: 'bg-cobalt-soft', icon: 'bg-cobalt text-white', blob: 'bg-cobalt' },
  coral: { card: 'bg-coral-soft', icon: 'bg-coral text-white', blob: 'bg-coral' },
  teal: { card: 'bg-teal-soft', icon: 'bg-teal text-white', blob: 'bg-teal' },
  violet: { card: 'bg-violet-soft', icon: 'bg-violet text-white', blob: 'bg-violet' },
  saffron: { card: 'bg-saffron-soft', icon: 'bg-saffron text-ink', blob: 'bg-saffron' },
  ink: { card: 'bg-ink text-white', icon: 'bg-white text-ink', blob: 'bg-cobalt' },
};

export function Features() {
  return (
    <section className="mx-auto max-w-7xl px-6 py-28 md:py-36">
      <h2 className="max-w-3xl text-[clamp(2.4rem,5.6vw,4.8rem)] font-bold leading-[1] tracking-[-0.04em]">
        <RevealText text="Tutto quello che serve per candidarti." />
      </h2>
      <Reveal className="mt-16 grid gap-5 md:grid-cols-3" stagger={0.07} amount={0.15}>
        {FEATURES.map((f) => (
          <RevealItem key={f.title} className={f.span}>
            <motion.article
              whileHover="hover"
              className={cn('group relative h-full overflow-hidden rounded-3xl p-8 md:p-10', TONE[f.color].card)}
            >
              <motion.span
                variants={{ hover: { rotate: -8, scale: 1.08 } }}
                transition={{ type: 'spring', stiffness: 300, damping: 15 }}
                className={cn('relative z-10 grid size-14 place-items-center rounded-2xl', TONE[f.color].icon)}
              >
                <f.icon size={26} strokeWidth={2} />
              </motion.span>
              <h3 className="mt-10 text-2xl font-bold tracking-tight">{f.title}</h3>
              <p className={cn('mt-3 max-w-md font-body text-[16px] leading-relaxed', f.color === 'ink' ? 'text-white/70' : 'text-ink-2')}>{f.body}</p>
              <motion.span
                aria-hidden
                variants={{ hover: { scale: 1.15, x: -10, y: -10 } }}
                transition={{ duration: 0.8, ease: EASE }}
                className={cn('absolute -bottom-16 -right-16 size-48 rounded-full', TONE[f.color].blob)}
                style={{ opacity: f.color === 'ink' ? 0.5 : 0.18 }}
              />
            </motion.article>
          </RevealItem>
        ))}
      </Reveal>
    </section>
  );
}

/* ── Pricing teaser ────────────────────────────────────────────────────── */
export function PricingTeaser() {
  return (
    <section className="bg-cloud py-28 md:py-36">
      <div className="mx-auto max-w-7xl px-6">
        <div className="grid items-end gap-10 md:grid-cols-[1.2fr_1fr]">
          <h2 className="text-[clamp(2.4rem,5.6vw,4.8rem)] font-bold leading-[1] tracking-[-0.04em]">
            <RevealText text="Paghi solo quando scarichi." />
          </h2>
          <Reveal><p className="font-body text-lg leading-relaxed text-mute">Creare, modificare e provare tutti i modelli è gratis. Il primo download è incluso. Nessun abbonamento da disdire.</p></Reveal>
        </div>
        <Reveal className="mt-16 grid gap-5 md:grid-cols-3" stagger={0.1}>
          <RevealItem><Plan name="Primo CV" price="0" note="incluso con la registrazione" items={['1 download PDF e Word', 'Tutti i modelli e colori', 'Controllo di leggibilità']} /></RevealItem>
          <RevealItem><Plan name="Un CV" price="1,99" note="pagamento unico" items={['Download illimitati di quel CV', 'Modifiche successive incluse', 'PDF e Word']} highlight /></RevealItem>
          <RevealItem><Plan name="Tre CV" price="4,99" note="pagamento unico" items={['Tre CV diversi', 'Ideale per adattarli agli annunci', 'Nessuna scadenza']} /></RevealItem>
        </Reveal>
      </div>
    </section>
  );
}

export function Plan({ name, price, note, items, highlight }: { name: string; price: string; note: string; items: string[]; highlight?: boolean }) {
  return (
    <motion.div
      whileHover={{ y: -8 }}
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      className={cn('flex h-full flex-col rounded-3xl p-8', highlight ? 'bg-cobalt text-white shadow-[0_30px_60px_-20px_rgb(47_69_255/0.6)]' : 'bg-white shadow-card ring-1 ring-black/5')}
    >
      <p className={cn('text-lg font-bold', highlight ? 'text-white/80' : 'text-ink-2')}>{name}</p>
      <p className="mt-6 flex items-baseline gap-1">
        <span className="text-7xl font-black tracking-[-0.05em]">{price}</span>
        <span className="text-2xl font-bold">&euro;</span>
      </p>
      <p className={cn('mt-1 text-[14px]', highlight ? 'text-white/70' : 'text-mute')}>{note}</p>
      <ul className="mt-8 space-y-3 font-body text-[15px]">
        {items.map((i) => (
          <li key={i} className="flex items-start gap-3">
            <span className={cn('mt-1.5 size-2 flex-none rounded-full', highlight ? 'bg-saffron' : 'bg-cobalt')} />{i}
          </li>
        ))}
      </ul>
    </motion.div>
  );
}

/* ── FAQ ───────────────────────────────────────────────────────────────── */
const FAQ = [
  ['Il PDF è uguale a quello che vedo nell’editor?', 'Sì. Il PDF viene generato dalla stessa pagina che vedi in anteprima, con gli stessi caratteri e le stesse interruzioni di pagina.'],
  ['I software di selezione leggono il mio CV?', 'Il testo del PDF è selezionabile e nell’ordine giusto. Se candidi a grandi aziende, i modelli Classico, Essenziale e Compatto sono i più sicuri.'],
  ['Devo pagare un abbonamento?', 'No. Paghi una volta per ogni CV che scarichi. Puoi modificarlo e riscaricarlo quante volte vuoi.'],
  ['Posso importare il CV che ho già?', 'Sì, da PDF, Word o dal profilo LinkedIn esportato in PDF. Controlla sempre i campi dopo l’importazione.'],
  ['Va bene per i concorsi pubblici?', 'Il modello Europass PA include data di nascita, nazionalità e la dichiarazione sostitutiva ai sensi del D.P.R. 445/2000.'],
  ['Dove sono salvati i miei dati?', 'Su server nell’Unione Europea. Puoi scaricare o cancellare tutto in qualsiasi momento dall’area personale.'],
] as const;

export function Faq({ items = FAQ, title = 'Domande frequenti' }: { items?: readonly (readonly [string, string])[]; title?: string } = {}) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="mx-auto grid max-w-7xl gap-12 px-6 py-28 md:grid-cols-[0.8fr_1.2fr] md:py-36">
      <h2 className="text-[clamp(2.4rem,5vw,4.2rem)] font-bold leading-[1] tracking-[-0.04em]"><RevealText text={title} /></h2>
      <Reveal stagger={0.06} amount={0.1}>
        {items.map(([q, a], i) => (
          <RevealItem key={q}>
            <div className="border-b border-line">
              <button className="flex w-full items-center justify-between gap-6 py-6 text-left text-xl font-bold tracking-tight" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                {q}
                <motion.span animate={{ rotate: open === i ? 45 : 0, backgroundColor: open === i ? 'var(--color-cobalt)' : 'var(--color-cloud)', color: open === i ? '#fff' : 'var(--color-ink)' }} className="grid size-10 flex-none place-items-center rounded-full">
                  <Plus size={18} />
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {open === i && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.45, ease: EASE }} className="overflow-hidden">
                    <p className="max-w-2xl pb-6 font-body text-[17px] leading-relaxed text-mute">{a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </RevealItem>
        ))}
      </Reveal>
    </section>
  );
}

/* ── Final call to action ──────────────────────────────────────────────── */
export function FinalCta() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'center center'] });
  const radius = useTransform(scrollYProgress, [0, 1], ['120px', '32px']);
  const scale = useTransform(scrollYProgress, [0, 1], [0.88, 1]);
  return (
    <section className="px-3 pb-3 sm:px-5 sm:pb-5">
      <motion.div ref={ref} style={{ borderRadius: radius, scale }} className="relative mx-auto overflow-hidden bg-cobalt px-6 py-28 text-center text-white md:py-40">
        <div aria-hidden className="absolute -left-20 -top-20 size-80 rounded-full bg-coral/90" />
        <div aria-hidden className="absolute -bottom-24 right-[8%] size-72 rotate-12 rounded-[60px] bg-saffron" />
        <div aria-hidden className="absolute right-[30%] top-10 size-16 rounded-full bg-teal" />
        <div className="relative">
          <h2 className="mx-auto max-w-4xl text-[clamp(2.6rem,7vw,6rem)] font-bold leading-[0.98] tracking-[-0.045em]">
            <RevealText text="Il prossimo colloquio inizia da qui." />
          </h2>
          <p className="mx-auto mt-6 max-w-lg font-body text-lg text-white/80">
            <Counter to={12} format={(n) => String(Math.round(n))} /> modelli, un editor che non ti fa perdere tempo, un PDF pronto da inviare.
          </p>
          <div className="mt-10 flex justify-center">
            <Magnetic><ButtonLink href="/crea-cv" size="lg" variant="ink" icon={<ArrowRight size={18} />}>Crea il tuo CV</ButtonLink></Magnetic>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
