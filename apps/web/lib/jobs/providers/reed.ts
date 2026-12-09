import 'server-only';

import type { JobCountry, RawJob } from '../types';
import { makeSalary } from '../salary';
import { cleanLine, htmlToText } from '../text';
import { basicAuth, fetchJson, type ProviderInput } from './shared';

export const name = 'Reed';
export const countries: readonly JobCountry[] = ['gb'];

type ReedJob = {
  jobId?: number;
  jobTitle?: string;
  employerName?: string;
  locationName?: string;
  jobDescription?: string;
  jobUrl?: string;
  date?: string; // dd/mm/yyyy
  minimumSalary?: number | null;
  maximumSalary?: number | null;
  currency?: string | null;
};

/** The whole ad: search results carry only its first ~450 characters. */
export async function fullText(id: string, signal: AbortSignal): Promise<string> {
  const key = process.env.REED_API_KEY;
  const n = id.match(/^reed:(\d+)$/)?.[1];
  if (!key || !n) return '';
  const j = await fetchJson<ReedJob>(name, `https://www.reed.co.uk/api/1.0/jobs/${n}`, { headers: { authorization: basicAuth(key) }, signal });
  return htmlToText(j.jobDescription, 40_000);
}

function ukDate(d: string | undefined): string | null {
  const m = d?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? new Date(Date.UTC(+m[3]!, +m[2]! - 1, +m[1]!)).toISOString() : null;
}

export async function search(p: ProviderInput, signal: AbortSignal): Promise<RawJob[]> {
  const key = process.env.REED_API_KEY;
  if (!key || p.country !== 'gb') return [];

  const params = new URLSearchParams({ resultsToTake: '50', resultsToSkip: String((Math.max(1, p.page) - 1) * 50) });
  if (p.q) params.set('keywords', p.q);
  if (p.where) params.set('locationName', p.where);

  const data = await fetchJson<{ results?: ReedJob[] }>(name, `https://www.reed.co.uk/api/1.0/search?${params}`, {
    headers: { authorization: basicAuth(key) },
    signal,
  });

  return (data.results ?? []).map((j): RawJob => ({
    id: `reed:${j.jobId}`,
    title: cleanLine(j.jobTitle),
    company: cleanLine(j.employerName),
    location: cleanLine(j.locationName),
    country: 'gb',
    description: htmlToText(j.jobDescription),
    url: j.jobUrl ?? `https://www.reed.co.uk/jobs/${j.jobId}`,
    source: name,
    postedAt: ukDate(j.date),
    // Reed gives annual figures for salaried roles and hourly ones for temp
    // work, with no period field: magnitude decides.
    salary: makeSalary(j.minimumSalary, j.maximumSalary, j.currency || 'GBP'),
    employmentType: null,
    remote: null,
    tags: [],
  }));
}
