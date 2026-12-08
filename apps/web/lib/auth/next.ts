import { type Locale, localeOfPath } from '@/lib/i18n/config';
import { href } from '@/lib/i18n/routes';

/** Only same-site relative paths are allowed as post-auth redirects; anything
 *  else falls back to the dashboard of the given locale. */
export function safeNext(n?: string | null, locale: Locale = 'it') {
  return n && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/\\') ? n : href('dashboard', locale);
}

/** The dashboard path of whichever site a redirect target belongs to. */
export const dashboardFor = (path: string) => href('dashboard', localeOfPath(path));
