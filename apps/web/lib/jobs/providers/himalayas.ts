import 'server-only';

import type { RawJob, Salary } from '../types';
import { COUNTRY_NAME } from '../geo';
import { makeSalary } from '../salary';
import { cleanLine, htmlToText } from '../text';
import { ALL_COUNTRIES, employmentFrom, fetchJson, isoDate, remoteEligibility, type ProviderInput } from './shared';

/* Himalayas remote-jobs search. Keyless; 20 results a page, filtered server
   side by the country candidates must live in. */

export const name = 'Himalayas';
export const countries = ALL_COUNTRIES;

type HimalayasJob = {
  title?: string;
  companyName?: string;
  companySlug?: string;
  employmentType?: string;
  minSalary?: number | null;
  maxSalary?: number | null;
  salaryPeriod?: string;
  currency?: string | null;
  locationRestrictions?: string[];
  categories?: string[];
  parentCategories?: string[];
  description?: string;
  excerpt?: string;
  pubDate?: number;
  applicationLink?: string;
  guid?: string;
};

const PERIOD: Record<string, Salary['period']> = { annual: 'year', yearly: 'year', monthly: 'month', weekly: 'week', daily: 'day', hourly: 'hour' };

async function page(p: ProviderInput, n: number, signal: AbortSignal): Promise<HimalayasJob[]> {
  const params = new URLSearchParams({ country: COUNTRY_NAME[p.country], page: String(n) });
  if (p.q) params.set('q', p.q);
  const data = await fetchJson<{ jobs?: HimalayasJob[] }>(name, `https://himalayas.app/jobs/api/search?${params}`, { signal });
  return data.jobs ?? [];
}

export async function search(p: ProviderInput, signal: AbortSignal): Promise<RawJob[]> {
  const first = Math.max(1, p.page) * 2 - 1;
  const [a, b] = await Promise.allSettled([page(p, first, signal), page(p, first + 1, signal)]);
  if (a.status === 'rejected') throw a.reason;
  const jobs = [...a.value, ...(b.status === 'fulfilled' ? b.value : [])];

  return jobs
    .filter((j) => j.title && j.guid)
    .map((j): RawJob => {
      const restrictions = j.locationRestrictions ?? [];
      const country = remoteEligibility(restrictions, p.country) ?? '';
      const slug = j.guid!.replace(/^https?:\/\/[^/]+\//, '');
      return {
        id: `himalayas:${slug}`,
        title: cleanLine(j.title),
        company: cleanLine(j.companyName),
        location: restrictions.length === 0 ? 'Remote' : restrictions.length <= 3 ? `Remote (${restrictions.join(', ')})` : 'Remote',
        country,
        description: htmlToText(j.description || j.excerpt),
        url: j.applicationLink || j.guid!,
        source: name,
        postedAt: isoDate(j.pubDate),
        salary: j.currency ? makeSalary(j.minSalary, j.maxSalary, j.currency, PERIOD[j.salaryPeriod ?? ''] ?? null) : null,
        employmentType: employmentFrom(j.employmentType),
        remote: 'remote',
        tags: [...(j.parentCategories ?? []), ...(j.categories ?? []).slice(0, 3)].map((t) => t.replace(/-/g, ' ')),
      };
    });
}
