import 'server-only';
import { z } from 'zod';
import { EMPLOYMENT_TYPES, JOB_CATEGORIES, JOB_COUNTRIES, SENIORITIES, WORK_MODES } from './types';
import type { Filters, Sort } from './match';

/* Query-string contract of the job routes. Lists are comma-separated. */
const list = <T extends readonly [string, ...string[]]>(values: T) =>
  z.string().optional().transform((v) => (v ? v.split(',').filter((x): x is T[number] => (values as readonly string[]).includes(x)) : undefined));

export const JobQuery = z.object({
  q: z.string().trim().max(120).default(''),
  where: z.string().trim().max(120).default(''),
  country: z.enum(JOB_COUNTRIES).optional(),
  page: z.coerce.number().int().min(1).max(5).default(1),
  sort: z.enum(['match', 'hot', 'recent', 'salary']).default('match'),
  category: list(JOB_CATEGORIES),
  seniority: list(SENIORITIES),
  mode: list(WORK_MODES),
  type: list(EMPLOYMENT_TYPES),
  salaryMin: z.coerce.number().int().min(0).max(1_000_000).optional(),
  posted: z.coerce.number().int().min(1).max(60).optional(),
  locale: z.enum(['it', 'en']).default('it'),
});

export function parseQuery(url: string) {
  const sp = Object.fromEntries(new URL(url).searchParams);
  const r = JobQuery.safeParse(sp);
  const q = r.success ? r.data : JobQuery.parse({});
  const filters: Filters = { category: q.category, seniority: q.seniority, workMode: q.mode, employmentType: q.type, salaryMin: q.salaryMin, postedWithin: q.posted };
  return { ...q, sort: q.sort as Sort, filters };
}
