import type { Locale } from './config';

/* Messages live next to the area that uses them (lib/i18n/messages/*.ts).
   Each module is defined with both languages side by side, and the English
   object is typed against the Italian one, so a missing or misspelt key is a
   type error. Values can be functions for interpolation and plurals. */

export type Messages<T> = Record<Locale, T>;

export function defineMessages<T>(it: T, en: NoInfer<T>): Messages<T> {
  return { it, en };
}

export * from './config';
export * from './routes';
