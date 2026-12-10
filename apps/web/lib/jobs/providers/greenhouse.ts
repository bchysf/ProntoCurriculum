import 'server-only';

import type { RawJob } from '../types';
import { detectCountries } from '../geo';
import { findSalaryInText } from '../salary';
import { cleanLine, htmlToText } from '../text';
import { sharedJson } from './sharedFeed';
import { posting, searchBoards, warmBoards, type AtsPosting, type Board } from './ats';
import { ALL_COUNTRIES, isoDate, workModeFrom, type ProviderInput } from './shared';

export const name = 'Greenhouse';
export const countries = ALL_COUNTRIES;

type GhJob = {
  id: number;
  title?: string;
  absolute_url?: string;
  location?: { name?: string };
  offices?: { name?: string; location?: string | null }[];
  departments?: { name?: string }[];
  first_published?: string;
  updated_at?: string;
  content?: string;
};

async function load(board: Board, signal: AbortSignal): Promise<AtsPosting[]> {
  const data = await sharedJson<{ jobs?: GhJob[] }>(name, `https://boards-api.greenhouse.io/v1/boards/${board.token}/jobs?content=true`, signal);
  return (data.jobs ?? []).map((j) => {
    const location = cleanLine(j.location?.name);
    const departments = (j.departments ?? []).map((d) => cleanLine(d.name).replace(/^\d+\s+/, '')).filter(Boolean);
    const locs = location.split(/;|\|/).map((s) => s.trim());
    const countriesHere = detectCountries(location);
    const firstCountry = countriesHere[0] ?? 'us';
    const job: RawJob = {
      id: `greenhouse:${board.token}:${j.id}`,
      title: cleanLine(j.title),
      company: board.company,
      location,
      country: '',
      description: '',
      url: j.absolute_url ?? `https://boards.greenhouse.io/${board.token}/jobs/${j.id}`,
      source: name,
      postedAt: isoDate(j.first_published ?? j.updated_at),
      salary: null,
      employmentType: null,
      remote: workModeFrom(/remote/i.test(location) ? 'remote' : /hybrid/i.test(location) ? 'hybrid' : null),
      tags: departments.slice(0, 2),
      companyUrl: `https://${board.site}`,
    };
    // Offices fill in when the location is just "Remote" or a city with no region.
    const officeNames = (j.offices ?? []).map((o) => cleanLine(o.location || o.name));
    const extra = countriesHere.length ? [] : officeNames;
    const detail = () => {
      const description = htmlToText(j.content);
      return { description, salary: findSalaryInText(description, firstCountry) };
    };
    return posting(job, [...locs, ...extra], { detail, haystack: departments.join(' ') });
  });
}

export function warm(): void {
  warmBoards('greenhouse', load);
}

export function search(p: ProviderInput, signal: AbortSignal): Promise<RawJob[]> {
  return searchBoards('greenhouse', load, p, signal);
}
