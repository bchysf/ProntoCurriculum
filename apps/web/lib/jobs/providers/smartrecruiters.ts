import 'server-only';

import type { JobCountry, RawJob } from '../types';
import { whereMatches } from '../geo';
import { cleanLine, hasAllTerms, htmlToText, queryTerms, searchable } from '../text';
import { aborted, employmentFrom, feedCache, fetchJson, isoDate, workModeFrom, type ProviderInput } from './shared';

/* Public postings API of SmartRecruiters, over employers hiring in the US and
   Canada. Unlike the other applicant tracking systems it filters by keyword
   and country itself, so each search asks it directly (large employers such
   as Bosch have thousands of postings). The list carries no ad text: the
   whole ad is fetched when a job is opened (fullText). Every company id below
   was checked to answer with US or Canadian postings. */

export const name = 'SmartRecruiters';
export const countries: readonly JobCountry[] = ['us', 'ca'];

type Company = { id: string; company: string; site: string };
const COMPANIES: readonly Company[] = [
  { id: 'Equinox', company: 'Equinox', site: 'equinox.com' },
  { id: 'BoschGroup', company: 'Bosch', site: 'bosch.com' },
  { id: 'Wabtec', company: 'Wabtec', site: 'wabteccorp.com' },
  { id: 'Continental', company: 'Continental', site: 'continental.com' },
  { id: 'AveryDennison', company: 'Avery Dennison', site: 'averydennison.com' },
  { id: 'Ubisoft2', company: 'Ubisoft', site: 'ubisoft.com' },
  { id: 'WesternDigital', company: 'Western Digital', site: 'westerndigital.com' },
  { id: 'Freshworks', company: 'Freshworks', site: 'freshworks.com' },
  { id: 'Experian', company: 'Experian', site: 'experian.com' },
  { id: 'NielsenIQ', company: 'NielsenIQ', site: 'nielseniq.com' },
  { id: 'Sutherland', company: 'Sutherland', site: 'sutherlandglobal.com' },
  { id: 'Canva', company: 'Canva', site: 'canva.com' },
];

type SrPosting = {
  id: string;
  name?: string;
  releasedDate?: string;
  company?: { name?: string };
  location?: { city?: string; region?: string; country?: string; remote?: boolean; hybrid?: boolean; fullLocation?: string };
  department?: { label?: string };
  function?: { label?: string };
  typeOfEmployment?: { label?: string };
};

type Section = { title?: string; text?: string };
type SrDetail = { jobAd?: { sections?: Record<'companyDescription' | 'jobDescription' | 'qualifications' | 'additionalInformation', Section | undefined> } };

const PER_COMPANY = 100; // the API maximum: its ranking is loose, so the title filter below needs room
const LOAD_TIMEOUT = 10_000;
const API = 'https://api.smartrecruiters.com/v1/companies';
const cache = feedCache<RawJob[]>(10 * 60_000, 200);

function toJob(c: Company, j: SrPosting, country: JobCountry): RawJob {
  const loc = j.location ?? {};
  const location = cleanLine(loc.fullLocation || [loc.city, loc.region].filter(Boolean).join(', '));
  return {
    id: `smartrecruiters:${c.id}:${j.id}`,
    title: cleanLine(j.name),
    company: cleanLine(j.company?.name) || c.company,
    location: loc.remote && !location ? 'Remote' : location,
    country,
    description: '',
    url: `https://jobs.smartrecruiters.com/${c.id}/${j.id}`,
    source: name,
    postedAt: isoDate(j.releasedDate),
    salary: null,
    employmentType: employmentFrom(j.typeOfEmployment?.label),
    remote: workModeFrom(loc.remote ? 'remote' : loc.hybrid ? 'hybrid' : null),
    tags: [j.department?.label, j.function?.label].map((t) => cleanLine(t)).filter((t) => t && t !== 'Other').slice(0, 2),
    companyUrl: `https://${c.site}`,
  };
}

export async function search(p: ProviderInput, signal: AbortSignal): Promise<RawJob[]> {
  if (p.country !== 'us' && p.country !== 'ca') return [];
  const country = p.country;
  const params = new URLSearchParams({ limit: String(PER_COMPANY), offset: String((Math.max(1, p.page) - 1) * PER_COMPANY), country });
  if (p.q) params.set('q', p.q);
  // The load keeps its own timeout so a slow answer still fills the cache
  // for the next search, even after this one has given up waiting.
  const load = cache.get(params.toString(), async () => {
    const own = AbortSignal.timeout(LOAD_TIMEOUT);
    let failed = 0;
    const lists = await Promise.all(COMPANIES.map((c) =>
      fetchJson<{ content?: SrPosting[] }>(name, `${API}/${c.id}/postings?${params}`, { signal: own })
        .then((d) => (d.content ?? []).map((j) => toJob(c, j, country)))
        .catch(() => { failed++; return [] as RawJob[]; }),
    ));
    if (failed === COMPANIES.length) throw new Error(`${name}: no company answered`);
    return lists.flat();
  });
  const jobs = await Promise.race([load, aborted(signal).then((): RawJob[] => { throw new Error(`${name}: still loading`); })]);
  // Its keyword search also matches loosely in the ad text; keep the postings
  // whose title or team carries every word, as for the other employer sources.
  const terms = queryTerms(p.q);
  return jobs.filter((j) =>
    hasAllTerms(searchable(`${j.title} ${j.tags.join(' ')}`), terms) &&
    (!p.where || j.remote === 'remote' || whereMatches(j.location, p.where)));
}

/** The whole ad of one posting, its sections in reading order. */
export async function fullText(id: string, signal: AbortSignal): Promise<string> {
  const m = id.match(/^smartrecruiters:([A-Za-z0-9_-]{1,60}):(\d{1,20})$/);
  if (!m || !COMPANIES.some((c) => c.id === m[1])) return '';
  const d = await fetchJson<SrDetail>(name, `${API}/${m[1]}/postings/${m[2]}`, { signal });
  const s = d.jobAd?.sections;
  if (!s) return '';
  const html = [s.jobDescription, s.qualifications, s.additionalInformation, s.companyDescription]
    .filter((x): x is Section => !!x?.text)
    .map((x) => `${x.title ? `<h3>${x.title}</h3>` : ''}${x.text}`)
    .join('');
  return htmlToText(html, 40_000);
}
