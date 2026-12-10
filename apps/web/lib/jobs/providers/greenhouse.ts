import 'server-only';

import type { RawJob } from '../types';
import { detectCountries } from '../geo';
import { findSalaryInText } from '../salary';
import { cleanLine, htmlToText } from '../text';
import { adExcerpt, sharedJson } from './sharedFeed';
import { BOARDS, posting, searchBoards, warmBoards, type AtsPosting, type Board } from './ats';
import { ALL_COUNTRIES, fetchJson, isoDate, workModeFrom, type ProviderInput } from './shared';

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

/** Only what load() reads, with the ad as text: the shared copy stays small. */
const trim = (d: { jobs?: GhJob[] }): { jobs: GhJob[] } => ({
  jobs: (d.jobs ?? []).map((j) => ({
    id: j.id, title: j.title, absolute_url: j.absolute_url, location: j.location ? { name: j.location.name } : undefined,
    offices: j.offices?.map((o) => ({ name: o.name, location: o.location })), departments: j.departments?.map((x) => ({ name: x.name })),
    first_published: j.first_published, updated_at: j.updated_at, content: adExcerpt(j.content),
  })),
});

const isBoard = (t: string) => BOARDS.some((b) => b.ats === 'greenhouse' && b.token === t);

/** The whole ad, loaded when a job is opened (searches keep an excerpt). */
export async function fullText(id: string, signal: AbortSignal): Promise<string> {
  const m = id.match(/^greenhouse:([\w-]{1,60}):(\d{1,20})$/);
  if (!m || !isBoard(m[1]!)) return '';
  const d = await fetchJson<{ content?: string }>(name, `https://boards-api.greenhouse.io/v1/boards/${m[1]}/jobs/${m[2]}`, { signal });
  return htmlToText(d.content, 40_000);
}

async function load(board: Board, signal: AbortSignal): Promise<AtsPosting[]> {
  const data = await sharedJson<{ jobs?: GhJob[] }>(name, `https://boards-api.greenhouse.io/v1/boards/${board.token}/jobs?content=true`, signal, trim);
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
