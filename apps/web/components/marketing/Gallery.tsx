'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { TemplateThumb } from '@/components/cv/TemplateThumb';
import { TEMPLATES } from '@/templates/registry';
import { ACCENT_HEX } from '@/templates/tokens';
import type { TemplateDef } from '@/templates/engine';
import type { Accent } from '@/lib/resume/schema';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;

export const FILTERS = [
  { id: 'tutti', label: 'Tutti', test: () => true },
  { id: 'una-colonna', label: 'Una colonna', test: (t: TemplateDef) => t.layout === 'single' },
  { id: 'due-colonne', label: 'Due colonne', test: (t: TemplateDef) => t.layout === 'two-column' },
  { id: 'creativi', label: 'Creativi', test: (t: TemplateDef) => t.layout === 'creative' },
  { id: 'europass', label: 'Europass', test: (t: TemplateDef) => t.layout === 'europass' },
  { id: 'senza-foto', label: 'Senza foto', test: (t: TemplateDef) => !t.photo },
  { id: 'ats', label: 'Più leggibili', test: (t: TemplateDef) => t.ats === 3 },
] as const;

const SWATCHES: Accent[] = ['cobalt', 'coral', 'saffron', 'teal', 'violet', 'ink'];

const LAYOUT_LABEL: Record<TemplateDef['layout'], string> = {
  single: 'Una colonna', 'two-column': 'Due colonne', creative: 'Creativo', europass: 'Europass',
};

export function Gallery({ initial }: { initial: string }) {
  const [filter, setFilter] = useState(FILTERS.some((f) => f.id === initial) ? initial : 'tutti');
  const list = useMemo(() => TEMPLATES.filter(FILTERS.find((f) => f.id === filter)!.test), [filter]);

  const pick = (id: string) => {
    setFilter(id);
    const url = new URL(window.location.href);
    if (id === 'tutti') url.searchParams.delete('filtro'); else url.searchParams.set('filtro', id);
    window.history.replaceState(null, '', url);
  };

  return (
    <>
      <LayoutGroup>
        <div className="sticky top-24 z-20 -mx-2 mb-12 flex gap-1.5 overflow-x-auto rounded-full bg-white/85 p-1.5 shadow-card ring-1 ring-black/5 backdrop-blur-xl [scrollbar-width:none] md:mx-0 md:w-fit" role="tablist" aria-label="Filtra i modelli">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => pick(f.id)}
              className={cn('relative shrink-0 rounded-full px-4 py-2 text-[14px] font-bold transition-colors', filter === f.id ? 'text-white' : 'text-ink-2 hover:text-ink')}
            >
              {filter === f.id && <motion.span layoutId="gallery-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <span className="relative">{f.label}</span>
            </button>
          ))}
        </div>
      </LayoutGroup>

      <motion.ul layout className="grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout" initial={false}>
          {list.map((t, i) => (
            <motion.li
              key={t.id}
              layout
              initial={{ opacity: 0, y: 40, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.6, ease: EASE, delay: Math.min(i, 6) * 0.05 } }}
              exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.25 } }}
            >
              <Card t={t} />
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>
      {list.length === 0 && <p className="py-20 text-center text-mute">Nessun modello con questi criteri.</p>}
    </>
  );
}

function Card({ t }: { t: TemplateDef }) {
  const [accent, setAccent] = useState<Accent>(t.defaults.accent);
  return (
    <article className="group">
      <Link href={`/crea-cv?modello=${t.id}&colore=${accent}`} className="relative block" aria-label={`Usa il modello ${t.name}`}>
        <div className="relative rounded-2xl bg-cloud p-5 transition-colors duration-500 group-hover:bg-[color-mix(in_srgb,var(--c)_12%,white)]" style={{ ['--c' as string]: ACCENT_HEX[accent].main }}>
          <div className="shadow-paper transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:-translate-y-2 group-hover:rotate-[-0.6deg]">
            <TemplateThumb id={t.id} accent={accent} />
          </div>
          <span className="pointer-events-none absolute inset-x-5 bottom-5 flex translate-y-3 items-center justify-center gap-2 rounded-full bg-ink py-3.5 text-[14px] font-bold text-white opacity-0 shadow-lift transition-all duration-500 ease-[var(--ease-out-expo)] group-hover:translate-y-0 group-hover:opacity-100">
            Usa questo modello <ArrowRight size={15} />
          </span>
        </div>
      </Link>
      <div className="mt-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold tracking-[-0.02em]">{t.name}</h2>
          <Swatches t={t} accent={accent} setAccent={setAccent} />
        </div>
        <p className="mt-1.5 font-body text-[14px] leading-relaxed text-mute">{t.description}</p>
        <div className="mt-3 flex flex-wrap gap-1.5 text-[12px] font-bold text-ink-2">
          <Tag>{LAYOUT_LABEL[t.layout]}</Tag>
          <Tag>{t.photo ? 'Con foto' : 'Senza foto'}</Tag>
          {t.ats === 3 && <Tag tone>Massima leggibilità</Tag>}
        </div>
      </div>
    </article>
  );
}

function Swatches({ t, accent, setAccent }: { t: TemplateDef; accent: Accent; setAccent: (a: Accent) => void }) {
  return (
        <div className="flex shrink-0 gap-0.5" role="radiogroup" aria-label={`Colore del modello ${t.name}`}>
          {SWATCHES.map((a) => (
            <button
              key={a}
              role="radio"
              aria-checked={accent === a}
              aria-label={ACCENT_HEX[a].label}
              onClick={() => setAccent(a)}
              className="relative grid size-6 place-items-center"
            >
              {accent === a && <motion.span layoutId={`ring-${t.id}`} className="absolute inset-0 rounded-full ring-2 ring-ink/70" transition={{ type: 'spring', stiffness: 500, damping: 32 }} />}
              <span className="size-3.5 rounded-full" style={{ background: ACCENT_HEX[a].main }} />
            </button>
          ))}
        </div>
  );
}

function Tag({ children, tone }: { children: React.ReactNode; tone?: boolean }) {
  return <span className={cn('rounded-full px-2.5 py-1', tone ? 'bg-teal-soft text-teal-deep' : 'bg-cloud')}>{children}</span>;
}
