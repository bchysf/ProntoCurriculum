import 'server-only';

import type { JobCountry, RawJob, Salary, WorkMode } from '../types';
import { makeSalary } from '../salary';
import { cleanLine, tidy } from '../text';
import { employmentFrom, fetchJson, isoDate, type ProviderInput } from './shared';

/* US federal jobs from data.usajobs.gov. Needs USAJOBS_API_KEY and the email
   the key was registered with (USAJOBS_EMAIL, sent as User-Agent). */

export const name = 'USAJOBS';
export const countries: readonly JobCountry[] = ['us'];

type Descriptor = {
  PositionID?: string;
  PositionTitle?: string;
  PositionURI?: string;
  ApplyURI?: string[];
  PositionLocationDisplay?: string;
  OrganizationName?: string;
  DepartmentName?: string;
  JobCategory?: { Name?: string }[];
  PositionSchedule?: { Name?: string }[];
  PositionOfferingType?: { Name?: string }[];
  PositionRemuneration?: { MinimumRange?: string; MaximumRange?: string; RateIntervalCode?: string }[];
  PublicationStartDate?: string;
  QualificationSummary?: string;
  UserArea?: {
    Details?: {
      JobSummary?: string;
      MajorDuties?: string[] | string;
      Education?: string;
      Requirements?: string;
      TeleworkEligible?: boolean;
      RemoteIndicator?: boolean;
    };
  };
};

const RATE: Record<string, Salary['period']> = { PA: 'year', PH: 'hour', PD: 'day', BW: 'week', PM: 'month', WC: 'year' };

function description(d: Descriptor): string {
  const det = d.UserArea?.Details ?? {};
  const duties = Array.isArray(det.MajorDuties) ? det.MajorDuties : det.MajorDuties ? [det.MajorDuties] : [];
  const parts = [
    det.JobSummary,
    duties.length ? 'Major duties\n\n' + duties.map((x) => `- ${x}`).join('\n') : '',
    d.QualificationSummary ? 'Qualifications\n\n' + d.QualificationSummary : '',
    det.Education ? 'Education\n\n' + det.Education : '',
  ];
  return tidy(parts.filter(Boolean).join('\n\n'));
}

function workMode(d: Descriptor): WorkMode | null {
  const det = d.UserArea?.Details;
  if (det?.RemoteIndicator) return 'remote';
  if (det?.TeleworkEligible) return 'hybrid';
  return null;
}

export async function search(p: ProviderInput, signal: AbortSignal): Promise<RawJob[]> {
  const key = process.env.USAJOBS_API_KEY;
  const email = process.env.USAJOBS_EMAIL;
  if (!key || !email || p.country !== 'us') return [];

  const params = new URLSearchParams({ ResultsPerPage: '50', Page: String(Math.max(1, p.page)), DatePosted: '60' });
  if (p.q) params.set('Keyword', p.q);
  if (p.where) params.set('LocationName', p.where);

  const data = await fetchJson<{ SearchResult?: { SearchResultItems?: { MatchedObjectDescriptor?: Descriptor }[] } }>(
    name,
    `https://data.usajobs.gov/api/search?${params}`,
    { headers: { host: 'data.usajobs.gov', 'user-agent': email, 'authorization-key': key }, signal },
  );

  return (data.SearchResult?.SearchResultItems ?? [])
    .map((it) => it.MatchedObjectDescriptor)
    .filter((d): d is Descriptor => !!d?.PositionTitle)
    .map((d): RawJob => {
      const pay = d.PositionRemuneration?.[0];
      const offering = d.PositionOfferingType?.[0]?.Name ?? '';
      return {
        id: `usajobs:${d.PositionID ?? d.PositionURI}`,
        title: cleanLine(d.PositionTitle),
        company: cleanLine(d.OrganizationName || d.DepartmentName),
        location: cleanLine(d.PositionLocationDisplay),
        country: 'us',
        description: description(d),
        url: d.ApplyURI?.[0] || d.PositionURI || '',
        source: name,
        postedAt: isoDate(d.PublicationStartDate),
        salary: pay
          ? makeSalary(Number(pay.MinimumRange) || null, Number(pay.MaximumRange) || null, 'USD', RATE[pay.RateIntervalCode ?? ''] ?? null)
          : null,
        employmentType: /temporary|term/i.test(offering) ? 'temporary' : employmentFrom(d.PositionSchedule?.[0]?.Name),
        remote: workMode(d),
        tags: ['Government', ...(d.JobCategory ?? []).map((c) => c.Name ?? '').filter(Boolean)].slice(0, 4),
        companyUrl: 'https://www.usajobs.gov',
      };
    });
}
