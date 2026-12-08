/* The two site languages. Italian lives at the root (unchanged URLs), English
   under /en with its own slugs. Locale is about the site UI; a CV's own
   language is ResumeData.lang and can differ (an Italian user writing an
   English CV). */

export const LOCALES = ['it', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'it';

export const isLocale = (v: unknown): v is Locale => v === 'it' || v === 'en';

/** Locale of a pathname: everything under /en is English. */
export const localeOfPath = (path: string): Locale => (path === '/en' || path.startsWith('/en/') ? 'en' : 'it');

/** BCP 47 tags for Intl formatting and <html lang>. */
export const INTL: Record<Locale, string> = { it: 'it-IT', en: 'en-GB' };
export const OG_LOCALE: Record<Locale, string> = { it: 'it_IT', en: 'en_GB' };

/** Default CV language and target country for a new CV on each site. */
export const CV_DEFAULTS: Record<Locale, { lang: 'IT' | 'EN'; country: string }> = {
  it: { lang: 'IT', country: 'it' },
  en: { lang: 'EN', country: 'gb' },
};
