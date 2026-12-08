import type { MetadataRoute } from 'next';
import { href, type RouteKey } from '@/lib/i18n/routes';
import { LOCALES } from '@/lib/i18n/config';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.prontocurriculum.it').replace(/\/$/, '');

/* Public pages only, each listed once per language with its counterpart as
   an alternate. Private areas (dashboard, editor) and auth pages stay out. */
const PAGES: { key: RouteKey; priority: number; changeFrequency: 'weekly' | 'monthly' | 'yearly' }[] = [
  { key: 'home', priority: 1, changeFrequency: 'weekly' },
  { key: 'templates', priority: 0.9, changeFrequency: 'monthly' },
  { key: 'pricing', priority: 0.8, changeFrequency: 'monthly' },
  { key: 'create', priority: 0.8, changeFrequency: 'monthly' },
  { key: 'privacy', priority: 0.2, changeFrequency: 'yearly' },
  { key: 'terms', priority: 0.2, changeFrequency: 'yearly' },
  { key: 'cookies', priority: 0.2, changeFrequency: 'yearly' },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.flatMap(({ key, priority, changeFrequency }) =>
    LOCALES.map((locale) => ({
      url: `${SITE}${href(key, locale)}`,
      changeFrequency,
      priority,
      alternates: { languages: { 'it-IT': `${SITE}${href(key, 'it')}`, 'en-GB': `${SITE}${href(key, 'en')}` } },
    })),
  );
}
