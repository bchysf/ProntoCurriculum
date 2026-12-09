import 'server-only';

import type { JobCountry, RawJob } from '../types';
import { whereMatches } from '../geo';
import { cleanLine, htmlToText, matchesAllTerms, queryTerms } from '../text';
import { employmentFrom, feedCache, fetchJson, isoDate, pageSlice, type ProviderInput } from './shared';

/* Arbeitnow: German-market postings only, no search parameters. The first
   few feed pages (300 jobs each) are cached and filtered here. */

export const name = 'Arbeitnow';
export const countries: readonly JobCountry[] = ['de'];

type ArbeitnowJob = {
  slug: string;
  company_name?: string;
  title?: string;
  description?: string;
  remote?: boolean;
  url?: string;
  tags?: string[];
  job_types?: string[];
  location?: string;
  created_at?: number;
};

const FEED_PAGES = 3;
const feed = feedCache<ArbeitnowJob[]>(30 * 60_000, FEED_PAGES + 1);

function feedPage(n: number): Promise<ArbeitnowJob[]> {
  return feed.get(String(n), async () => {
    const data = await fetchJson<{ data?: ArbeitnowJob[] }>(name, `https://www.arbeitnow.com/api/job-board-api?page=${n}`, {
      signal: AbortSignal.timeout(15_000),
    });
    return data.data ?? [];
  });
}

function employment(types: string[] | undefined) {
  for (const t of types ?? []) {
    const v = t.toLowerCase();
    if (/praktikum|intern|student|werkstudent/.test(v)) return 'internship' as const;
    if (/teilzeit|part/.test(v)) return 'part-time' as const;
    if (v.includes('befristet') && !v.includes('unbefristet')) return 'temporary' as const;
    if (/freelance|freiberuf/.test(v)) return 'contract' as const;
  }
  for (const t of types ?? []) {
    const e = employmentFrom(t);
    if (e) return e;
  }
  return (types ?? []).some((t) => /unbefristet|vollzeit|full/i.test(t)) ? ('full-time' as const) : null;
}

export async function search(p: ProviderInput, signal: AbortSignal): Promise<RawJob[]> {
  if (p.country !== 'de') return [];
  const pages = await Promise.race([
    Promise.allSettled(Array.from({ length: FEED_PAGES }, (_, i) => feedPage(i + 1))),
    new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })),
  ]);
  const jobs = pages.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  const terms = queryTerms(p.q);

  const hits = jobs.filter((j) => {
    if (!matchesAllTerms(`${j.title} ${(j.tags ?? []).join(' ')}`, terms)) return false;
    return !p.where || j.remote || whereMatches(j.location ?? '', p.where);
  });

  return pageSlice(hits, p.page).map((j): RawJob => ({
    id: `arbeitnow:${j.slug}`,
    title: cleanLine(j.title),
    company: cleanLine(j.company_name),
    location: cleanLine(j.location) || (j.remote ? 'Remote' : ''),
    country: 'de',
    description: htmlToText(j.description),
    url: j.url ?? '',
    source: name,
    postedAt: isoDate(j.created_at),
    salary: null,
    employmentType: employment(j.job_types),
    remote: j.remote ? 'remote' : null,
    tags: j.tags ?? [],
  }));
}
