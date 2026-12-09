import 'server-only';

import type { JobCountry, RawJob } from '../types';
import { parseSalaryText } from '../salary';
import { cleanLine, htmlToText } from '../text';
import { employmentFrom, fetchJson, isoDate, type ProviderInput } from './shared';

/* Jooble keys are issued per country site. Ours belongs to jooble.org (US):
   the country subdomains (ca.jooble.org, uk.jooble.org...) answer 403, and
   asking jooble.org for "Toronto, Canada" returns a handful of mislabelled US
   postings ("Ontario, CA" is Ontario, California). So it serves the US only. */

export const name = 'Jooble';
export const countries: readonly JobCountry[] = ['us'];

type JoobleJob = {
  id?: string | number;
  title?: string;
  company?: string;
  location?: string;
  snippet?: string;
  link?: string;
  updated?: string;
  salary?: string;
  type?: string;
  source?: string;
};

export async function search(p: ProviderInput, signal: AbortSignal): Promise<RawJob[]> {
  const key = process.env.JOOBLE_API_KEY;
  if (!key || !countries.includes(p.country)) return [];

  const data = await fetchJson<{ jobs?: JoobleJob[] }>(name, `https://jooble.org/api/${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ keywords: p.q, location: p.where, page: Math.max(1, p.page), ResultOnPage: 50 }),
    signal,
  });

  return (data.jobs ?? [])
    .filter((j) => j.title && j.link)
    .map((j): RawJob => {
      const loc = cleanLine(j.location);
      return {
        id: `jooble:${j.id ?? j.link}`,
        title: cleanLine(j.title),
        company: cleanLine(j.company),
        location: loc,
        country: p.country,
        description: htmlToText(j.snippet),
        url: j.link ?? '',
        source: name,
        postedAt: isoDate(j.updated),
        salary: parseSalaryText(j.salary, p.country),
        employmentType: employmentFrom(j.type),
        remote: /^remote$/i.test(loc) ? 'remote' : null,
        tags: [],
      };
    });
}
