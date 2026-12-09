import { LOCALES, type Locale, localeOfPath } from './config';

/* Every internal page has one key and a path per locale. Links are built
   with href(key, locale) so the two sites never drift apart, and the
   language switch maps the current page to its counterpart. */

export const ROUTES = {
  home: { it: '/', en: '/en' },
  templates: { it: '/modelli-cv', en: '/en/resume-templates' },
  pricing: { it: '/prezzi', en: '/en/pricing' },
  privacy: { it: '/privacy', en: '/en/privacy' },
  terms: { it: '/termini', en: '/en/terms' },
  cookies: { it: '/cookie', en: '/en/cookies' },
  login: { it: '/accedi', en: '/en/login' },
  signup: { it: '/registrati', en: '/en/signup' },
  resetPassword: { it: '/reimposta-password', en: '/en/reset-password' },
  create: { it: '/crea-cv', en: '/en/create' },
  editor: { it: '/editor', en: '/en/editor' },
  dashboard: { it: '/area-personale', en: '/en/dashboard' },
  profile: { it: '/area-personale/profilo', en: '/en/dashboard/profile' },
  account: { it: '/area-personale/account', en: '/en/dashboard/account' },
  tailor: { it: '/area-personale/adatta', en: '/en/dashboard/tailor' },
  jobs: { it: '/area-personale/lavoro', en: '/en/dashboard/jobs' },
  applications: { it: '/area-personale/candidature', en: '/en/dashboard/applications' },
  letters: { it: '/area-personale/lettere', en: '/en/dashboard/letters' },
  signOut: { it: '/auth/esci', en: '/auth/esci?lang=en' },
} as const satisfies Record<string, Record<Locale, string>>;

export type RouteKey = keyof typeof ROUTES;

/** Path of a page in a locale, with an optional sub-path (e.g. an id). */
export function href(key: RouteKey, locale: Locale, sub?: string): string {
  const base = ROUTES[key][locale];
  if (!sub) return base;
  return `${base.replace(/\/$/, '')}/${sub.replace(/^\//, '')}`;
}

/** Private areas that need a session, in every locale. */
export const PRIVATE_PREFIXES = LOCALES.flatMap((l) => [ROUTES.dashboard[l], ROUTES.editor[l]]);

/** Finds the route key and trailing sub-path of a pathname, longest match first. */
export function matchRoute(path: string): { key: RouteKey; locale: Locale; sub: string } | null {
  const locale = localeOfPath(path);
  const clean = path.replace(/\/$/, '') || '/';
  let best: { key: RouteKey; sub: string; len: number } | null = null;
  for (const key of Object.keys(ROUTES) as RouteKey[]) {
    const base = ROUTES[key][locale].split('?')[0];
    if (clean === base || (base !== '/' && clean.startsWith(base + '/'))) {
      if (!best || base.length > best.len) best = { key, sub: clean.slice(base.length).replace(/^\//, ''), len: base.length };
    }
  }
  return best ? { key: best.key, locale, sub: best.sub } : null;
}

/** The same page in the other language, or that language's home. */
export function switchLocalePath(path: string, to: Locale): string {
  const m = matchRoute(path);
  if (!m) return ROUTES.home[to];
  return href(m.key, to, m.sub || undefined);
}

/** hreflang alternates for a page's metadata. */
export function alternates(key: RouteKey, locale: Locale, sub?: string) {
  return {
    canonical: href(key, locale, sub),
    languages: { 'it-IT': href(key, 'it', sub), 'en-GB': href(key, 'en', sub), 'x-default': href(key, 'it', sub) },
  };
}
