'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { TemplateThumb } from '@/components/cv/TemplateThumb';
import { TEMPLATES } from '@/templates/registry';
import { ACCENT_HEX, ACCENT_NAMES } from '@/templates/tokens';
import { templateDescription } from '@/templates/descriptions';
import { sampleFor } from '@/templates/sample';
import { useLocale, useT } from '@/lib/i18n/client';
import { FILTER_PARAM, FILTER_SLUGS, createHref, filterFromSlug, type FilterId } from './filters';
import { galleryMessages } from './messages';
import type { TemplateDef } from '@/templates/engine';
import type { Accent } from '@/lib/resume/schema';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;

export const FILTERS: { id: FilterId; test: (t: TemplateDef) => boolean }[] = [
  { id: 'all', test: () => true },
  { id: 'single', test: (t) => t.layout === 'single' },
  { id: 'two-column', test: (t) => t.layout === 'two-column' },
  { id: 'creative', test: (t) => t.layout === 'creative' },
  { id: 'europass', test: (t) => t.layout === 'europass' },
  { id: 'no-photo', test: (t) => !t.photo },
  { id: 'ats', test: (t) => t.ats === 3 },
];

const SWATCHES: Accent[] = ['cobalt', 'coral', 'saffron', 'teal', 'violet', 'ink'];

/** `initial` is the filter slug from the URL, in either language. */
export function Gallery({ initial }: { initial: string }) {
  const locale = useLocale();
  const m = useT(galleryMessages);
  const [filter, setFilter] = useState<FilterId>(filterFromSlug(initial));
  const list = useMemo(() => TEMPLATES.filter(FILTERS.find((f) => f.id === filter)!.test), [filter]);

  const pick = (id: FilterId) => {
    setFilter(id);
    const url = new URL(window.location.href);
    if (id === 'all') url.searchParams.delete(FILTER_PARAM[locale]); else url.searchParams.set(FILTER_PARAM[locale], FILTER_SLUGS[locale][id]);
    window.history.replaceState(null, '', url);
  };

  return (
    <>
      <LayoutGroup>
        <div className="sticky top-24 z-20 -mx-2 mb-12 flex gap-1.5 overflow-x-auto rounded-full bg-white/85 p-1.5 shadow-card ring-1 ring-black/5 backdrop-blur-xl [scrollbar-width:none] md:mx-0 md:w-fit" role="tablist" aria-label={m.filterAria}>
          {FILTERS.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => pick(f.id)}
              className={cn('relative shrink-0 rounded-full px-4 py-2 text-[14px] font-bold transition-colors', filter === f.id ? 'text-white' : 'text-ink-2 hover:text-ink')}
            >
              {filter === f.id && <motion.span layoutId="gallery-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <span className="relative">{m.filters[f.id]}</span>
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
      {list.length === 0 && <p className="py-20 text-center text-mute">{m.empty}</p>}
    </>
  );
}

function Card({ t }: { t: TemplateDef }) {
  const [accent, setAccent] = useState<Accent>(t.defaults.accent);
  const locale = useLocale();
  const m = useT(galleryMessages);
  return (
    <article className="group">
      <Link href={createHref(locale, t.id, accent)} className="relative block" aria-label={m.useAria(t.name)}>
        <div className="relative rounded-2xl bg-cloud p-5 transition-colors duration-500 group-hover:bg-[color-mix(in_srgb,var(--c)_12%,white)]" style={{ ['--c' as string]: ACCENT_HEX[accent].main }}>
          <div className="shadow-paper transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:-translate-y-2 group-hover:rotate-[-0.6deg]">
            <TemplateThumb id={t.id} accent={accent} data={sampleFor(locale)} />
          </div>
          <span className="pointer-events-none absolute inset-x-5 bottom-5 flex translate-y-3 items-center justify-center gap-2 rounded-full bg-ink py-3.5 text-[14px] font-bold text-white opacity-0 shadow-lift transition-all duration-500 ease-[var(--ease-out-expo)] group-hover:translate-y-0 group-hover:opacity-100">
            {m.useThis} <ArrowRight size={15} />
          </span>
        </div>
      </Link>
      <div className="mt-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold tracking-[-0.02em]">{t.name}</h2>
          <Swatches t={t} accent={accent} setAccent={setAccent} />
        </div>
        <p className="mt-1.5 font-body text-[14px] leading-relaxed text-mute">{templateDescription(t, locale)}</p>
        <div className="mt-3 flex flex-wrap gap-1.5 text-[12px] font-bold text-ink-2">
          <Tag>{m.layout[t.layout]}</Tag>
          <Tag>{t.photo ? m.withPhoto : m.noPhoto}</Tag>
          {t.ats === 3 && <Tag tone>{m.topAts}</Tag>}
        </div>
      </div>
    </article>
  );
}

function Swatches({ t, accent, setAccent }: { t: TemplateDef; accent: Accent; setAccent: (a: Accent) => void }) {
  const locale = useLocale();
  const m = useT(galleryMessages);
  return (
        <div className="flex shrink-0 gap-0.5" role="radiogroup" aria-label={m.colorAria(t.name)}>
          {SWATCHES.map((a) => (
            <button
              key={a}
              role="radio"
              aria-checked={accent === a}
              aria-label={ACCENT_NAMES[locale][a]}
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
