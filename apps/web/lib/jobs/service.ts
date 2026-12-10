import 'server-only';
import { searchJobs, facetsOf } from './search';
import { fullText as reedFullText } from './providers/reed';
import { fullText as srFullText } from './providers/smartrecruiters';
import { fullText as ghFullText } from './providers/greenhouse';
import { fullText as leverFullText } from './providers/lever';
import { fullText as ashbyFullText } from './providers/ashby';
import { applyFilters, rank, type Candidate } from './match';
import { defaultCountry } from './candidate';
import { parseQuery } from './query';
import type { Job, JobCountry, RankedJob, SearchResponse } from './types';

/* The two job queries behind the routes (and their dev twins). */

type Ctx = { ip: string; userAgent: string };
type Cand = { candidate: Candidate; country: JobCountry } | null;

export async function runSearch(url: string, ctx: Ctx, cand: Cand, preset?: { q: string; country: JobCountry }): Promise<SearchResponse & { country: string }> {
  const q = parseQuery(url);
  if (preset) { q.q = preset.q; q.where = ''; q.page = 1; }
  const country = preset?.country ?? q.country ?? cand?.country ?? defaultCountry(q.locale);
  const { jobs, providers } = await searchJobs({ q: q.q, where: q.where, country, page: q.page }, ctx);
  const filtered = applyFilters(jobs, q.filters);
  const sort = q.sort === 'match' && !cand ? 'hot' : q.sort;
  return {
    jobs: rank(filtered, cand?.candidate ?? null, q.locale, sort),
    // Facets describe the whole result set, so each chip shows what it would leave.
    facets: facetsOf(jobs),
    total: filtered.length,
    providers,
    personalised: Boolean(cand),
    country,
  };
}

/* Searches built from the target role and recent titles, merged and scored:
   the best matches, and the hottest jobs among the good ones. */
export async function runForYou(url: string, ctx: Ctx, cand: NonNullable<Cand>) {
  const q = parseQuery(url);
  const country = q.country ?? cand.country;
  const queries = cand.candidate.titles.slice(0, 2);
  const results = await Promise.all(queries.map((title) => searchJobs({ q: title, where: '', country, page: 1 }, ctx).catch(() => ({ jobs: [] as Job[], providers: [] }))));
  const byId = new Map<string, Job>();
  for (const r of results) for (const j of r.jobs) if (!byId.has(j.id)) byId.set(j.id, j);
  const ranked: RankedJob[] = rank([...byId.values()], { ...cand.candidate, country }, q.locale, 'match');
  // The first page of results for the main title, from the same (cached)
  // search, so the page needs one request instead of two in a row.
  const initial = await runSearch(url, ctx, { candidate: cand.candidate, country }, { q: queries[0] ?? '', country });
  const good = ranked.filter((j) => (j.match?.score ?? 0) >= 45);
  return {
    country,
    titles: queries,
    skills: cand.candidate.skills.slice(0, 20),
    best: good.slice(0, 12),
    hot: [...good].sort((a, b) => b.hot - a.hot).slice(0, 8),
    initial,
  };
}

export const ctxOf = (req: Request, ip: string): Ctx => ({ ip, userAgent: req.headers.get('user-agent') ?? 'Mozilla/5.0' });

/* The whole text of an ad whose board only sent a snippet in the search
   results. Kept for an hour: ads rarely change and boards limit calls. */
const fullCache = new Map<string, { at: number; text: string }>();
export async function runFullText(url: string): Promise<{ description: string }> {
  const id = new URL(url).searchParams.get('id') ?? '';
  const fetchFull =
    /^reed:\d{1,12}$/.test(id) ? reedFullText
    : /^smartrecruiters:[\w-]{1,60}:\d{1,20}$/.test(id) ? srFullText
    : /^greenhouse:[\w-]{1,60}:\d{1,20}$/.test(id) ? ghFullText
    : /^lever:[\w-]{1,60}:[0-9a-f-]{36}$/i.test(id) ? leverFullText
    : /^ashby:[\w-]{1,60}:[0-9a-f-]{36}$/i.test(id) ? ashbyFullText
    : null;
  if (!fetchFull) return { description: '' };
  const hit = fullCache.get(id);
  if (hit && Date.now() - hit.at < 3_600_000) return { description: hit.text };
  const text = await fetchFull(id, AbortSignal.timeout(8000)).catch(() => '');
  if (text) {
    if (fullCache.size > 500) fullCache.delete(fullCache.keys().next().value!);
    fullCache.set(id, { at: Date.now(), text });
  }
  return { description: text };
}
