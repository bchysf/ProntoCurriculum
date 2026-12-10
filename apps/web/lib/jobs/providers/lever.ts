import 'server-only';

import type { RawJob, Salary } from '../types';
import { countryCode, currencyFor, detectCountries } from '../geo';
import { findSalaryInText, makeSalary } from '../salary';
import { cleanLine, htmlToText } from '../text';
import { adExcerpt, sharedJson } from './sharedFeed';
import { BOARDS, posting, searchBoards, warmBoards, type AtsPosting, type Board } from './ats';
import { ALL_COUNTRIES, employmentFrom, fetchJson, isoDate, workModeFrom, type ProviderInput } from './shared';

export const name = 'Lever';
export const countries = ALL_COUNTRIES;

type LeverJob = {
  id: string;
  text?: string;
  hostedUrl?: string;
  applyUrl?: string;
  createdAt?: number;
  country?: string;
  workplaceType?: string;
  categories?: { commitment?: string; location?: string; team?: string; department?: string; allLocations?: string[] };
  description?: string;
  lists?: { text?: string; content?: string }[];
  additional?: string;
  salaryRange?: { min?: number; max?: number; currency?: string; interval?: string };
};

const INTERVAL: Record<string, Salary['period']> = {
  'per-year-salary': 'year',
  'per-month-salary': 'month',
  'per-week-salary': 'week',
  'per-day-wage': 'day',
  'per-hour-wage': 'hour',
};

function html(j: LeverJob): string {
  const lists = (j.lists ?? []).map((l) => `<h3>${l.text ?? ''}</h3><ul>${l.content ?? ''}</ul>`).join('');
  return `${j.description ?? ''}${lists}${j.additional ?? ''}`;
}

/** Only what load() reads, with the ad as text: the shared copy stays small. */
const trim = (d: LeverJob[]): LeverJob[] =>
  (Array.isArray(d) ? d : []).map((j) => ({
    id: j.id, text: j.text, hostedUrl: j.hostedUrl, createdAt: j.createdAt, country: j.country, workplaceType: j.workplaceType,
    categories: j.categories, salaryRange: j.salaryRange, description: adExcerpt(html(j)),
  }));

const isBoard = (t: string) => BOARDS.some((b) => b.ats === 'lever' && b.token === t);

/** The whole ad, loaded when a job is opened (searches keep an excerpt). */
export async function fullText(id: string, signal: AbortSignal): Promise<string> {
  const m = id.match(/^lever:([\w-]{1,60}):([0-9a-f-]{36})$/i);
  if (!m || !isBoard(m[1]!)) return '';
  const d = await fetchJson<LeverJob>(name, `https://api.lever.co/v0/postings/${m[1]}/${m[2]}?mode=json`, { signal });
  return htmlToText(html(d), 40_000);
}

async function load(board: Board, signal: AbortSignal): Promise<AtsPosting[]> {
  const data = await sharedJson<LeverJob[]>(name, `https://api.lever.co/v0/postings/${board.token}?mode=json`, signal, trim);
  return (Array.isArray(data) ? data : []).map((j) => {
    const cat = j.categories ?? {};
    const locations = cat.allLocations?.length ? cat.allLocations : [cat.location ?? ''];
    const location = cleanLine(cat.location || locations.join('; '));
    const cc = countryCode(j.country);
    const salaryCountry = cc || detectCountries(location)[0] || 'us';
    const r = j.salaryRange;
    const job: RawJob = {
      id: `lever:${board.token}:${j.id}`,
      title: cleanLine(j.text),
      company: board.company,
      location,
      country: '',
      description: '',
      url: j.hostedUrl ?? `https://jobs.lever.co/${board.token}/${j.id}`,
      source: name,
      postedAt: isoDate(j.createdAt),
      salary: null,
      employmentType: employmentFrom(cat.commitment),
      remote: workModeFrom(j.workplaceType),
      tags: [cat.team, cat.department].filter((t): t is string => !!t).slice(0, 2),
      companyUrl: `https://${board.site}`,
    };
    const detail = () => {
      const description = htmlToText(html(j));
      const salary =
        r?.min || r?.max
          ? makeSalary(r.min, r.max, r.currency || currencyFor(salaryCountry), INTERVAL[r.interval ?? ''] ?? null)
          : findSalaryInText(description, salaryCountry);
      return { description, salary };
    };
    return posting(job, locations, {
      detail,
      haystack: `${cat.team ?? ''} ${cat.department ?? ''}`,
      countries: cc ? [cc] : [],
      remote: j.workplaceType === 'remote' || undefined,
      foreign: !!j.country && !cc,
    });
  });
}

export function warm(): void {
  warmBoards('lever', load);
}

export function search(p: ProviderInput, signal: AbortSignal): Promise<RawJob[]> {
  return searchBoards('lever', load, p, signal);
}
