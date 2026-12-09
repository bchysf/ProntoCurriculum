import 'server-only';

import type { Facets, Job, ProviderResult, SearchParams } from './types';
import { classify } from './classify';
import { EMPLOYER_SOURCES, providersFor, warmProviders, type Provider } from './providers';
import { ATS_WAIT } from './providers/ats';
import { fold } from './text';

/* Runs every provider serving the country in parallel, classifies, merges
   duplicates, drops stale postings and caches the result for ten minutes. */

/* Answer within ~4s: a source that is slower is left out of this answer, and
   the employer boards keep loading in the background for the next one. */
const PROVIDER_TIMEOUT = 4_000;

// Start downloading the employer boards as soon as a server instance loads
// this module, not when the first visitor searches.
warmProviders();
const MAX_AGE_DAYS = 60;
const CACHE_TTL = 10 * 60_000;
/** An answer given while some sources were still loading is kept briefly, so
    the next visitor gets the complete one. */
const PARTIAL_TTL = 45_000;
const CACHE_MAX = 200;

type Result = { jobs: Job[]; providers: ProviderResult[] };
type Ctx = { ip: string; userAgent: string; signal?: AbortSignal };

const cache = new Map<string, { at: number; ttl: number; promise: Promise<Result> }>();

function cacheKey(p: SearchParams): string {
  const norm = (s: string) => fold(s).replace(/\s+/g, ' ').trim();
  return [norm(p.q), norm(p.where), p.country, Math.max(1, p.page)].join('|');
}

export async function searchJobs(p: SearchParams, ctx: Ctx): Promise<Result> {
  const params: SearchParams = {
    q: p.q.trim().slice(0, 120),
    where: p.where.trim().slice(0, 80),
    country: p.country,
    page: Math.max(1, Math.min(20, Math.floor(p.page) || 1)),
  };
  const key = cacheKey(params);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < hit.ttl) return hit.promise;

  const promise = run(params, ctx);
  const entry = { at: Date.now(), ttl: CACHE_TTL, promise };
  cache.delete(key);
  cache.set(key, entry);
  promise.then((r) => {
    const partial = r.providers.some((p) => (!p.ok && /timed out|loading/.test(p.error ?? '')) || (EMPLOYER_SOURCES.has(p.provider) && p.ms >= ATS_WAIT - 100));
    if (partial) entry.ttl = PARTIAL_TTL;
  }, () => {});
  while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
  // A failed run must not be served from cache.
  promise.catch(() => cache.get(key)?.promise === promise && cache.delete(key));
  return promise;
}

async function runProvider(provider: Provider, p: SearchParams, ctx: Ctx) {
  const started = Date.now();
  const timeout = AbortSignal.timeout(PROVIDER_TIMEOUT);
  const signal = ctx.signal ? AbortSignal.any([timeout, ctx.signal]) : timeout;
  try {
    const jobs = await provider.search({ ...p, ip: ctx.ip, userAgent: ctx.userAgent }, signal);
    return { jobs, result: { provider: provider.name, ok: true, count: jobs.length, ms: Date.now() - started } };
  } catch (err) {
    const error =
      signal.aborted && timeout.aborted ? `timed out after ${PROVIDER_TIMEOUT / 1000}s` : err instanceof Error ? err.message : String(err);
    return { jobs: [], result: { provider: provider.name, ok: false, count: 0, ms: Date.now() - started, error } };
  }
}

async function run(p: SearchParams, ctx: Ctx): Promise<Result> {
  const providers = providersFor(p.country);
  const settled = await Promise.allSettled(providers.map((pr) => runProvider(pr, p, ctx)));

  const lists: Job[][] = [];
  const results: ProviderResult[] = [];
  settled.forEach((s, i) => {
    if (s.status === 'fulfilled') {
      results.push(s.value.result);
      lists.push(s.value.jobs.filter((j) => j.title && j.url).map(classify));
    } else {
      results.push({ provider: providers[i]!.name, ok: false, count: 0, ms: 0, error: String(s.reason) });
      lists.push([]);
    }
  });

  // Interleave providers so one prolific board can't bury the others; the
  // caller ranks the final list.
  const interleaved: Job[] = [];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) for (const l of lists) if (l[i]) interleaved.push(l[i]!);

  const cutoff = Date.now() - MAX_AGE_DAYS * 86_400_000;
  const fresh = interleaved.filter((j) => !j.postedAt || Date.parse(j.postedAt) >= cutoff);
  return { jobs: dedupe(fresh), providers: results };
}

// ---------------------------------------------------------------------------
// De-duplication
// ---------------------------------------------------------------------------

const COMPANY_SUFFIX = /\b(inc|llc|ltd|limited|corp|corporation|co|company|gmbh|ag|sa|sas|srl|spa|s\.p\.a|s\.r\.l|plc|bv|nv|lp|llp|pty|ulc)\b\.?/g;

function normTitle(t: string): string {
  return fold(t)
    .replace(/\((m|w|d|f|h|x)([/|,]\s*(m|w|d|f|h|x))+\)|\b(m\/w\/d|w\/m\/d|f\/h|h\/f|m\/f)\b/g, ' ')
    .replace(/\b(sr)\b\.?/g, 'senior')
    .replace(/\b(jr)\b\.?/g, 'junior')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function normCompany(c: string): string {
  return fold(c).replace(COMPANY_SUFFIX, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function normCity(location: string): string {
  return fold(location.split(/[,;(|-]/)[0] ?? '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function dedupeKey(j: Job): string {
  return `${normTitle(j.title)}|${normCompany(j.company)}|${normCity(j.location)}`;
}

function isEmployer(j: Job): boolean {
  return EMPLOYER_SOURCES.has(j.source);
}

function merge(a: Job, b: Job): Job {
  // Keep the employer's own copy as the base when there is one.
  const [base, other] = !isEmployer(a) && isEmployer(b) ? [b, a] : [a, b];
  const postedAt =
    base.postedAt && other.postedAt ? (base.postedAt < other.postedAt ? base.postedAt : other.postedAt) : base.postedAt ?? other.postedAt;
  return {
    ...base,
    description: other.description.length > base.description.length ? other.description : base.description,
    skills: base.skills.length >= other.skills.length ? base.skills : other.skills,
    postedAt,
    salary: base.salary ?? other.salary,
    annualSalary: base.annualSalary ?? other.annualSalary,
    tags: [...new Set([...base.tags, ...other.tags])].slice(0, 8),
    sources: [...new Set([...base.sources, ...other.sources])],
    companyUrl: base.companyUrl ?? other.companyUrl,
    fullTextId: base.fullTextId ?? other.fullTextId,
    country: base.country || other.country,
  };
}

/** Aggregators repeat one ad across dozens of nearby towns with the same
    text; those collapse into the first copy. */
function textKey(j: Job): string | null {
  if (j.description.length < 120) return null;
  return `${normTitle(j.title)}|${normCompany(j.company)}|${fold(j.description.slice(0, 240)).replace(/\s+/g, ' ')}`;
}

function dedupe(jobs: Job[]): Job[] {
  const byKey = new Map<string, number>();
  const byText = new Map<string, number>();
  const byId = new Map<string, number>();
  const out: Job[] = [];
  for (const j of jobs) {
    const hasCompany = !!normCompany(j.company);
    const key = dedupeKey(j);
    const tkey = hasCompany ? textKey(j) : null;
    const at = byId.get(j.id) ?? (hasCompany ? byKey.get(key) : undefined) ?? (tkey ? byText.get(tkey) : undefined);
    if (at === undefined) {
      byId.set(j.id, out.length);
      byKey.set(key, out.length);
      if (tkey) byText.set(tkey, out.length);
      out.push(j);
    } else {
      out[at] = merge(out[at]!, j);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Facets
// ---------------------------------------------------------------------------

export function facetsOf(jobs: Job[]): Facets {
  const f: Facets = { category: {}, seniority: {}, workMode: {}, employmentType: {}, withSalary: 0 };
  for (const j of jobs) {
    f.category[j.category] = (f.category[j.category] ?? 0) + 1;
    f.seniority[j.seniority] = (f.seniority[j.seniority] ?? 0) + 1;
    f.workMode[j.workMode] = (f.workMode[j.workMode] ?? 0) + 1;
    f.employmentType[j.employmentType] = (f.employmentType[j.employmentType] ?? 0) + 1;
    if (j.annualSalary) f.withSalary++;
  }
  return f;
}
