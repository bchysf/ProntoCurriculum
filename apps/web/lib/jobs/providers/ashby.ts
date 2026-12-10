import 'server-only';

import type { JobCountry, RawJob, Salary } from '../types';
import { countryCode, detectCountries } from '../geo';
import { findSalaryInText, makeSalary } from '../salary';
import { cleanLine, htmlToText } from '../text';
import { sharedJson } from './sharedFeed';
import { posting, searchBoards, warmBoards, type AtsPosting, type Board } from './ats';
import { ALL_COUNTRIES, employmentFrom, isoDate, workModeFrom, type ProviderInput } from './shared';

export const name = 'Ashby';
export const countries = ALL_COUNTRIES;

type Address = { postalAddress?: { addressCountry?: string; addressRegion?: string; addressLocality?: string } };
type AshbyJob = {
  id: string;
  title?: string;
  department?: string;
  team?: string;
  employmentType?: string;
  location?: string;
  secondaryLocations?: { location?: string; address?: Address }[];
  address?: Address;
  publishedAt?: string;
  isListed?: boolean;
  isRemote?: boolean;
  workplaceType?: string;
  jobUrl?: string;
  descriptionHtml?: string;
  compensation?: {
    summaryComponents?: { compensationType?: string; interval?: string; currencyCode?: string | null; minValue?: number | null; maxValue?: number | null }[];
  };
};

const INTERVAL: Record<string, Salary['period']> = { '1 YEAR': 'year', '1 MONTH': 'month', '1 WEEK': 'week', '1 DAY': 'day', '1 HOUR': 'hour' };

function salaryOf(j: AshbyJob): Salary | null {
  const c = j.compensation?.summaryComponents?.find((x) => x.compensationType === 'Salary' && (x.minValue || x.maxValue));
  if (!c || !c.currencyCode) return null;
  return makeSalary(c.minValue, c.maxValue, c.currencyCode, INTERVAL[c.interval ?? ''] ?? null);
}

async function load(board: Board, signal: AbortSignal): Promise<AtsPosting[]> {
  const data = await sharedJson<{ jobs?: AshbyJob[] }>(name, `https://api.ashbyhq.com/posting-api/job-board/${board.token}?includeCompensation=true`, signal);
  return (data.jobs ?? [])
    .filter((j) => j.isListed !== false)
    .map((j) => {
      const location = cleanLine(j.location);
      const secondary = (j.secondaryLocations ?? []).map((s) => cleanLine(s.location));
      const addressNames = [j.address, ...(j.secondaryLocations ?? []).map((s) => s.address)]
        .map((a) => a?.postalAddress?.addressCountry)
        .filter((c): c is string => !!c);
      const addressCountries = addressNames.map(countryCode).filter((c): c is JobCountry => !!c);
      const salaryCountry = addressCountries[0] ?? detectCountries(location)[0] ?? 'us';
      const job: RawJob = {
        id: `ashby:${board.token}:${j.id}`,
        title: cleanLine(j.title),
        company: board.company,
        location: secondary.length ? `${location}; ${secondary.slice(0, 3).join('; ')}` : location,
        country: '',
        description: '',
        url: j.jobUrl ?? `https://jobs.ashbyhq.com/${board.token}/${j.id}`,
        source: name,
        postedAt: isoDate(j.publishedAt),
        salary: null,
        employmentType: employmentFrom(j.employmentType),
        remote: workModeFrom(j.workplaceType) ?? (j.isRemote ? 'remote' : null),
        tags: [...new Set([j.department, j.team])].filter((t): t is string => !!t),
        companyUrl: `https://${board.site}`,
      };
      const detail = () => {
        const description = htmlToText(j.descriptionHtml);
        return { description, salary: salaryOf(j) ?? findSalaryInText(description, salaryCountry) };
      };
      return posting(job, [location, ...secondary], {
        detail,
        haystack: `${j.department ?? ''} ${j.team ?? ''}`,
        countries: addressCountries,
        remote: !!j.isRemote || undefined,
        foreign: addressNames.length > addressCountries.length,
      });
    });
}

export function warm(): void {
  warmBoards('ashby', load);
}

export function search(p: ProviderInput, signal: AbortSignal): Promise<RawJob[]> {
  return searchBoards('ashby', load, p, signal);
}
