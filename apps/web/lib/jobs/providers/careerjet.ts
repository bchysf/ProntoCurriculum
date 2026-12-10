import 'server-only';

import type { JobCountry, RawJob, Salary } from '../types';
import { currencyFor } from '../geo';
import { makeSalary, parseSalaryText } from '../salary';
import { cleanLine, fold, htmlToText } from '../text';
import { basicAuth, fetchJson, isoDate, SITE_URL, type ProviderInput } from './shared';

/* Careerjet v4. The key only works from the server IPs registered with
   Careerjet, and every call must carry the end user's IP and user agent. */

export const name = 'Careerjet';

const LOCALES: Partial<Record<JobCountry, string>> = {
  us: 'en_US', ca: 'en_CA', gb: 'en_GB', ie: 'en_IE', au: 'en_AU', it: 'it_IT', de: 'de_DE', at: 'de_AT',
  ch: 'de_CH', fr: 'fr_FR', be: 'fr_BE', es: 'es_ES', nl: 'nl_NL', pl: 'pl_PL',
};
export const countries = Object.keys(LOCALES) as JobCountry[];

function locale(p: ProviderInput): string {
  // Quebec searches go to the French-Canadian index.
  if (p.country === 'ca' && /\b(quebec|qc|montreal|laval|gatineau|sherbrooke|trois-rivieres|levis|longueuil)\b/.test(fold(p.where))) {
    return 'fr_CA';
  }
  return LOCALES[p.country]!;
}

type CareerjetJob = {
  title?: string;
  company?: string;
  locations?: string;
  description?: string;
  url?: string;
  date?: string;
  salary?: string;
  salary_min?: number | string;
  salary_max?: number | string;
  salary_currency_code?: string;
  salary_type?: string;
  site?: string;
};

const PERIOD: Record<string, Salary['period']> = { Y: 'year', M: 'month', W: 'week', D: 'day', H: 'hour' };

function salaryOf(j: CareerjetJob, country: string): Salary | null {
  const min = Number(j.salary_min);
  const max = Number(j.salary_max);
  if (min > 0 || max > 0) {
    return makeSalary(min || null, max || null, j.salary_currency_code || currencyFor(country), PERIOD[j.salary_type ?? ''] ?? null);
  }
  return parseSalaryText(j.salary, country);
}

function idOf(url: string): string {
  // Careerjet redirect URLs carry a stable job hash in the path or query.
  const m = url.match(/[?&](?:jobid|id)=([^&]+)/i) ?? url.match(/\/([a-f0-9]{16,})(?:\.html)?(?:[?#]|$)/i);
  return m ? m[1]! : url;
}

export async function search(p: ProviderInput, signal: AbortSignal): Promise<RawJob[]> {
  const key = process.env.CAREERJET_API_KEY;
  if (!key || !LOCALES[p.country]) return [];

  const params = new URLSearchParams({
    locale_code: locale(p),
    page_size: '50',
    page: String(Math.max(1, p.page)),
    sort: 'relevance',
    user_ip: p.ip || '127.0.0.1',
    user_agent: p.userAgent || 'Mozilla/5.0',
  });
  if (p.q) params.set('keywords', p.q);
  if (p.where) params.set('location', p.where);

  const data = await fetchJson<{ jobs?: CareerjetJob[] }>(name, `https://search.api.careerjet.net/v4/query?${params}`, {
    headers: { authorization: basicAuth(key), referer: SITE_URL },
    signal,
  });

  return (data.jobs ?? [])
    .filter((j) => j.title && j.url)
    .map((j): RawJob => ({
      id: `careerjet:${p.country}:${idOf(j.url!)}`,
      title: cleanLine(j.title),
      company: cleanLine(j.company),
      location: cleanLine(j.locations),
      country: p.country,
      description: htmlToText(j.description),
      url: j.url!,
      source: name,
      postedAt: isoDate(j.date),
      salary: salaryOf(j, p.country),
      employmentType: null,
      remote: null,
      tags: [],
    }));
}
