'use client';

import { createContext, useCallback, useContext } from 'react';
import type { Locale } from './config';
import { href as buildHref, type RouteKey } from './routes';
import type { Messages } from './index';

/* Client side of i18n: the locale comes from the root layout of each site
   (app/(it) or app/en) and never changes within a page. */

const LocaleContext = createContext<Locale>('it');

export function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export const useLocale = () => useContext(LocaleContext);

/** The messages of one area in the current locale. */
export function useT<T>(messages: Messages<T>): T {
  return messages[useContext(LocaleContext)];
}

/** Locale-bound link builder: const to = useHref(); to('pricing'). */
export function useHref() {
  const locale = useContext(LocaleContext);
  return useCallback((key: RouteKey, sub?: string) => buildHref(key, locale, sub), [locale]);
}
