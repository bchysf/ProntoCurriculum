import 'server-only';

import type { EmploymentType, JobCountry, RawJob, SearchParams, WorkMode } from '../types';
import { detectCountries } from '../geo';

export type ProviderInput = SearchParams & { ip: string; userAgent: string };

export type Provider = {
  name: string;
  countries: readonly JobCountry[];
  search: (p: ProviderInput, signal: AbortSignal) => Promise<RawJob[]>;
};

export const ALL_COUNTRIES: readonly JobCountry[] = [
  'us', 'ca', 'gb', 'it', 'de', 'fr', 'es', 'nl', 'ie', 'ch', 'at', 'be', 'pl', 'au',
];

export const SITE_URL = 'https://www.prontocurriculum.it';
export const SERVER_UA = 'Mozilla/5.0 (compatible; ProntoCurriculumJobs/1.0; +https://www.prontocurriculum.it)';

export class ProviderError extends Error {
  constructor(provider: string, status: number, detail = '') {
    super(`${provider} HTTP ${status}${detail ? `: ${detail.slice(0, 120)}` : ''}`);
  }
}

export async function fetchJson<T>(provider: string, url: string, init: RequestInit & { signal: AbortSignal }): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { accept: 'application/json', 'user-agent': SERVER_UA, ...(init.headers ?? {}) },
    cache: 'no-store',
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new ProviderError(provider, res.status, body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  }
  return (await res.json()) as T;
}

export function basicAuth(user: string, pass = ''): string {
  return 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64');
}

/** Maps a provider's employment wording to ours; null when it says nothing usable. */
export function employmentFrom(value: string | null | undefined): EmploymentType | null {
  if (!value) return null;
  const v = value.toLowerCase().replace(/[_\s]+/g, '-');
  if (/intern|stage|tirocin|praktik|werkstud|apprentice/.test(v)) return 'internship';
  if (/part-?time|parttime|teilzeit|temps-partiel|tempo-parziale/.test(v)) return 'part-time';
  if (/contract|freelance|contractor|consult|1099/.test(v)) return 'contract';
  if (/temp|seasonal|fixed-term|befristet|determinat/.test(v)) return 'temporary';
  if (/full-?time|fulltime|permanent|vollzeit|cdi|indeterminat|unbefristet/.test(v)) return 'full-time';
  return null;
}

export function workModeFrom(value: string | null | undefined): WorkMode | null {
  if (!value) return null;
  const v = value.toLowerCase();
  if (/hybrid/.test(v)) return 'hybrid';
  if (/remote/.test(v)) return 'remote';
  if (/on-?site|in-?office|office/.test(v)) return 'onsite';
  return null;
}

export function isoDate(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined || value === '') return null;
  const d =
    typeof value === 'number'
      ? new Date(value < 1e12 ? value * 1000 : value)
      : new Date(/^\d{4}-\d{2}-\d{2}T[\d:.]+$/.test(value) ? value + 'Z' : value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Resolves when the signal aborts (never rejects), for racing partial work. */
export function aborted(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    signal.addEventListener('abort', () => resolve(), { once: true });
  });
}

/** A tiny TTL memo for whole-feed fetches shared by every search. The fetch
    runs on its own timeout, not the caller's, so a slow first load still
    finishes and warms the cache for the next request. */
export function feedCache<T>(ttlMs: number, max = 64) {
  const entries = new Map<string, { at: number; promise: Promise<T>; value?: T }>();
  return {
    get(key: string, load: () => Promise<T>): Promise<T> {
      const hit = entries.get(key);
      if (hit && Date.now() - hit.at < ttlMs) return hit.promise;
      const entry: { at: number; promise: Promise<T>; value?: T } = { at: Date.now(), promise: Promise.resolve() as Promise<T> };
      entry.promise = load().then(
        (v) => {
          entry.value = v;
          return v;
        },
        (err: unknown) => {
          if (entries.get(key) === entry) entries.delete(key);
          throw err;
        },
      );
      entries.set(key, entry);
      while (entries.size > max) entries.delete(entries.keys().next().value!);
      return entry.promise;
    },
    peek(key: string): T | undefined {
      const hit = entries.get(key);
      return hit && Date.now() - hit.at < ttlMs ? hit.value : undefined;
    },
  };
}

const EUROPE: readonly JobCountry[] = ['gb', 'it', 'de', 'fr', 'es', 'nl', 'ie', 'ch', 'at', 'be', 'pl'];

/** For remote boards: given the posting's "candidates must be in" text, the
    country to show for a search in `requested` — the code when it names that
    country, '' when it is worldwide or a region covering it, null when the
    posting is for somewhere else. */
export function remoteEligibility(restriction: string | string[] | null | undefined, requested: JobCountry): string | null {
  const text = (Array.isArray(restriction) ? restriction.join(', ') : restriction ?? '').trim();
  if (!text || /worldwide|anywhere|global|international/i.test(text)) return '';
  const named = detectCountries(text);
  if (named.includes(requested)) return requested;
  if (/north america/i.test(text) && (requested === 'us' || requested === 'ca')) return '';
  if (/americas/i.test(text) && (requested === 'us' || requested === 'ca')) return '';
  if (/\b(europe|emea|eu|european)\b/i.test(text) && EUROPE.includes(requested)) return '';
  if (/\b(apac|oceania)\b/i.test(text) && requested === 'au') return '';
  return null;
}

export const PAGE_SIZE = 50;

export function pageSlice<T>(items: T[], page: number, size = PAGE_SIZE): T[] {
  const p = Math.max(1, page);
  return items.slice((p - 1) * size, p * size);
}
