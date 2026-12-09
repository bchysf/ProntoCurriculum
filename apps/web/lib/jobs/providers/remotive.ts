import 'server-only';

import type { RawJob } from '../types';
import { parseSalaryText } from '../salary';
import { cleanLine, htmlToText, matchesAllTerms, queryTerms } from '../text';
import { ALL_COUNTRIES, employmentFrom, feedCache, fetchJson, isoDate, remoteEligibility, type ProviderInput } from './shared';

/* Remotive's public feed is small (it publishes a delayed subset) and its
   ?search= parameter currently returns the whole feed regardless, so the feed
   is fetched once, cached, and filtered here. */

export const name = 'Remotive';
export const countries = ALL_COUNTRIES;

type RemotiveJob = {
  id: number;
  url?: string;
  title?: string;
  company_name?: string;
  category?: string;
  tags?: string[];
  job_type?: string;
  publication_date?: string;
  candidate_required_location?: string;
  salary?: string;
  description?: string;
};

const feed = feedCache<RemotiveJob[]>(30 * 60_000, 2);

export async function search(p: ProviderInput, signal: AbortSignal): Promise<RawJob[]> {
  const jobs = await Promise.race([
    feed.get('all', async () => {
      const data = await fetchJson<{ jobs?: RemotiveJob[] }>(name, 'https://remotive.com/api/remote-jobs', {
        signal: AbortSignal.timeout(15_000),
      });
      return data.jobs ?? [];
    }),
    new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })),
  ]);
  if (p.page > 1) return [];
  const terms = queryTerms(p.q);

  const out: RawJob[] = [];
  for (const j of jobs) {
    const country = remoteEligibility(j.candidate_required_location, p.country);
    if (country === null) continue;
    if (!matchesAllTerms(`${j.title} ${j.category ?? ''} ${(j.tags ?? []).join(' ')}`, terms)) continue;
    // "$" on a remote board is US dollars unless the post is for Canada alone.
    const salaryCountry = /^\s*canada\s*$/i.test(j.candidate_required_location ?? '') ? 'ca' : 'us';
    out.push({
      id: `remotive:${j.id}`,
      title: cleanLine(j.title),
      company: cleanLine(j.company_name),
      location: cleanLine(j.candidate_required_location) || 'Remote',
      country,
      description: htmlToText(j.description),
      url: j.url ?? '',
      source: name,
      postedAt: isoDate(j.publication_date),
      salary: parseSalaryText(j.salary, salaryCountry),
      employmentType: employmentFrom(j.job_type),
      remote: 'remote',
      tags: [j.category, ...(j.tags ?? []).slice(0, 4)].filter((t): t is string => !!t),
    });
  }
  return out;
}
