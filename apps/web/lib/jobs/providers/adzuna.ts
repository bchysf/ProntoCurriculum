import 'server-only';

import type { JobCountry, RawJob } from '../types';
import { currencyFor } from '../geo';
import { makeSalary } from '../salary';
import { cleanLine, htmlToText } from '../text';
import { fetchJson, isoDate, type ProviderInput } from './shared';

export const name = 'Adzuna';
export const countries: readonly JobCountry[] = ['us', 'ca', 'gb', 'it', 'de', 'fr', 'es', 'nl', 'at', 'ch', 'pl', 'be', 'au'];

type AdzunaJob = {
  id: string | number;
  title?: string;
  company?: { display_name?: string };
  location?: { display_name?: string; area?: string[] };
  description?: string;
  redirect_url?: string;
  created?: string;
  salary_min?: number;
  salary_max?: number;
  salary_is_predicted?: string | number;
  contract_time?: 'full_time' | 'part_time';
  contract_type?: 'permanent' | 'contract';
  category?: { label?: string; tag?: string };
};

function location(j: AdzunaJob): string {
  const area = j.location?.area ?? [];
  // area is [country, state/region, county, city]; "City, State" reads best.
  if (area.length >= 3) {
    const city = area[area.length - 1]!;
    return city === area[1] ? city : `${city}, ${area[1]}`;
  }
  return cleanLine(j.location?.display_name);
}

export async function search(p: ProviderInput, signal: AbortSignal): Promise<RawJob[]> {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey || !countries.includes(p.country)) return [];

  const params = new URLSearchParams({
    app_id: appId,
    app_key: appKey,
    results_per_page: '50',
    max_days_old: '60',
    'content-type': 'application/json',
  });
  if (p.q) params.set('what', p.q);
  if (p.where) params.set('where', p.where);

  const data = await fetchJson<{ results?: AdzunaJob[] }>(
    name,
    `https://api.adzuna.com/v1/api/jobs/${p.country}/search/${Math.max(1, p.page)}?${params}`,
    { signal },
  );
  const currency = currencyFor(p.country);

  return (data.results ?? []).map((j): RawJob => {
    // Adzuna fills salary_min/max with its own estimate when the ad has none;
    // only show figures the employer actually published.
    const predicted = String(j.salary_is_predicted ?? '0') === '1';
    const category = j.category?.label?.replace(/\s+Jobs$/i, '').trim();
    return {
      id: `adzuna:${j.id}`,
      title: cleanLine(j.title),
      company: cleanLine(j.company?.display_name),
      location: location(j),
      country: p.country,
      description: htmlToText(j.description),
      url: j.redirect_url ?? '',
      source: name,
      postedAt: isoDate(j.created),
      salary: predicted ? null : makeSalary(j.salary_min, j.salary_max, currency),
      employmentType:
        j.contract_type === 'contract' ? 'contract' : j.contract_time === 'part_time' ? 'part-time' : j.contract_time === 'full_time' ? 'full-time' : null,
      remote: null,
      tags: category && !/unknown|other\/general/i.test(category) ? [category] : [],
    };
  });
}
