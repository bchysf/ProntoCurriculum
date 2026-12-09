import 'server-only';

import type { JobCountry, RawJob, Salary } from '../types';
import { makeSalary } from '../salary';
import { cleanLine, htmlToText, matchesAllTerms, queryTerms } from '../text';
import { employmentFrom, fetchJson, isoDate, type ProviderInput } from './shared';

/* Jobicy remote jobs, filtered by the country candidates may live in. Its
   `tag` filter also matches descriptions loosely, so results are re-checked
   against the query here. No pagination: page 1 only. */

export const name = 'Jobicy';

const GEO: Record<JobCountry, string> = {
  us: 'usa', ca: 'canada', gb: 'uk', it: 'italy', de: 'germany', fr: 'france', es: 'spain', nl: 'netherlands',
  ie: 'ireland', ch: 'switzerland', at: 'austria', be: 'belgium', pl: 'poland', au: 'australia',
};
export const countries = Object.keys(GEO) as JobCountry[];

type JobicyJob = {
  id: number;
  url?: string;
  jobTitle?: string;
  companyName?: string;
  jobIndustry?: string[];
  jobType?: string[];
  jobGeo?: string;
  jobLevel?: string;
  jobExcerpt?: string;
  jobDescription?: string;
  pubDate?: string;
  salaryMin?: number | string;
  salaryMax?: number | string;
  salaryCurrency?: string;
  salaryPeriod?: string;
};

const PERIOD: Record<string, Salary['period']> = { yearly: 'year', monthly: 'month', weekly: 'week', daily: 'day', hourly: 'hour' };

export async function search(p: ProviderInput, signal: AbortSignal): Promise<RawJob[]> {
  if (!GEO[p.country] || p.page > 1) return [];
  const params = new URLSearchParams({ count: '50', geo: GEO[p.country] });
  if (p.q) params.set('tag', p.q);

  const data = await fetchJson<{ jobs?: JobicyJob[] }>(name, `https://jobicy.com/api/v2/remote-jobs?${params}`, { signal });
  const terms = queryTerms(p.q);

  return (data.jobs ?? [])
    .filter((j) => j.jobTitle && matchesAllTerms(`${j.jobTitle} ${(j.jobIndustry ?? []).join(' ')}`, terms))
    .map((j): RawJob => {
      const geo = cleanLine(j.jobGeo);
      const salary = j.salaryCurrency
        ? makeSalary(Number(j.salaryMin) || null, Number(j.salaryMax) || null, j.salaryCurrency, PERIOD[j.salaryPeriod ?? ''] ?? null)
        : null;
      return {
        id: `jobicy:${j.id}`,
        title: cleanLine(j.jobTitle),
        company: cleanLine(j.companyName),
        location: geo ? `Remote (${geo.replace(/\s*,\s*/g, ', ')})` : 'Remote',
        country: /anywhere|worldwide/i.test(geo) ? '' : p.country,
        description: htmlToText(j.jobDescription || j.jobExcerpt),
        url: j.url ?? '',
        source: name,
        postedAt: isoDate(j.pubDate),
        salary,
        employmentType: employmentFrom(j.jobType?.[0]),
        remote: 'remote',
        tags: (j.jobIndustry ?? []).map((t) => cleanLine(t)),
      };
    });
}
