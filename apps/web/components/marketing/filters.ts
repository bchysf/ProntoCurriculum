import { href, type Locale } from '@/lib/i18n';

/* Template gallery filters. Each has a stable id and a URL slug per site:
   /modelli-cv?filtro=due-colonne and /en/resume-templates?filter=two-column. */

export const FILTER_IDS = ['all', 'single', 'two-column', 'creative', 'europass', 'no-photo', 'ats'] as const;
export type FilterId = (typeof FILTER_IDS)[number];

export const FILTER_PARAM: Record<Locale, string> = { it: 'filtro', en: 'filter' };

export const FILTER_SLUGS: Record<Locale, Record<FilterId, string>> = {
  it: { all: 'tutti', single: 'una-colonna', 'two-column': 'due-colonne', creative: 'creativi', europass: 'europass', 'no-photo': 'senza-foto', ats: 'ats' },
  en: { all: 'all', single: 'one-column', 'two-column': 'two-column', creative: 'creative', europass: 'europass', 'no-photo': 'no-photo', ats: 'ats' },
};

/** Filter id from a slug in either language; 'all' when unknown. */
export function filterFromSlug(slug: string | undefined): FilterId {
  if (!slug) return 'all';
  for (const l of ['it', 'en'] as const) {
    const hit = FILTER_IDS.find((id) => FILTER_SLUGS[l][id] === slug);
    if (hit) return hit;
  }
  return 'all';
}

/** Link to the gallery with a filter applied. */
export function templatesHref(locale: Locale, filter?: FilterId): string {
  const base = href('templates', locale);
  return !filter || filter === 'all' ? base : `${base}?${FILTER_PARAM[locale]}=${FILTER_SLUGS[locale][filter]}`;
}

/** Link that opens the CV wizard with a template (and colour) preselected. */
export function createHref(locale: Locale, template: string, accent?: string): string {
  const [t, c] = locale === 'en' ? ['template', 'color'] : ['modello', 'colore'];
  return `${href('create', locale)}?${t}=${template}${accent ? `&${c}=${accent}` : ''}`;
}
