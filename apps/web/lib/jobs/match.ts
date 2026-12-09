import 'server-only';
import { classify, extractSkills } from './classify';
import { SENIORITIES, type Facets, type Job, type JobCategory, type Match, type RankedJob, type Seniority } from './types';
import { sortReverseChronological, totalYearsOfExperience } from '@/lib/ai/cvStandard';
import type { Level, ProfileData, ResumeData } from '@/lib/resume/schema';
import type { Locale } from '@/lib/i18n';

/* Who the user is, as the matcher sees them, and how every job scores
   against that. Deterministic and explainable: each point of the score comes
   with a reason the user can read. Two numbers per job:
   - match (0-100): fit with this person (title, skills, level, place);
   - hot (0-100): how much the market wants this job right now (fresh,
     posted on several boards, salary shown, employer hiring directly). */

export type Candidate = {
  titles: string[]; // target role first
  skills: string[]; // canonical names (classify's dictionary) plus the CV's own
  categories: JobCategory[];
  seniority: Seniority;
  country: string;
  city: string;
};

const STOP = new Set([
  'and', 'the', 'for', 'with', 'of', 'in', 'to', 'a', 'an', 'e', 'di', 'del', 'della', 'per', 'con', 'il', 'la', 'le', 'gli', 'de', 'des', 'du', 'et', 'und', 'der', 'die', 'y', 'en',
  'senior', 'junior', 'sr', 'jr', 'lead', 'head', 'staff', 'principal', 'ii', 'iii', 'iv', 'i', 'intern', 'm', 'f', 'w', 'd', 'h', 'remote', 'hybrid', 'full', 'time', 'part',
]);
// Same job, different words: folded to one token before comparing titles.
const SYNONYMS: Record<string, string> = {
  developer: 'engineer', dev: 'engineer', programmer: 'engineer', sviluppatore: 'engineer', developpeur: 'engineer', entwickler: 'engineer', desarrollador: 'engineer', ingegnere: 'engineer', software: 'software',
  frontend: 'front', 'front-end': 'front', backend: 'back', 'back-end': 'back', fullstack: 'full', 'full-stack': 'full',
  analista: 'analyst', analyste: 'analyst', analytiker: 'analyst', manager: 'manager', responsabile: 'manager', gestionnaire: 'manager', leiter: 'manager', gerente: 'manager',
  infermiere: 'nurse', infermiera: 'nurse', infirmier: 'nurse', infirmiere: 'nurse', pflegefachkraft: 'nurse', enfermero: 'nurse', enfermera: 'nurse', rn: 'nurse',
  commerciale: 'sales', vendite: 'sales', venditore: 'sales', commercial: 'sales', vertrieb: 'sales', ventas: 'sales',
  contabile: 'accountant', comptable: 'accountant', buchhalter: 'accountant', contador: 'accountant',
  designer: 'designer', progettista: 'designer', ux: 'ux', ui: 'ui',
  marketing: 'marketing', 'e-commerce': 'ecommerce', ecommerce: 'ecommerce', commerce: 'ecommerce',
  magazziniere: 'warehouse', magazzino: 'warehouse', cameriere: 'server', cameriera: 'server', waiter: 'server', waitress: 'server',
  insegnante: 'teacher', docente: 'teacher', enseignant: 'teacher', lehrer: 'teacher', profesor: 'teacher',
  cuoco: 'cook', chef: 'cook', autista: 'driver', fahrer: 'driver', chauffeur: 'driver', conducente: 'driver',
};

export function titleTokens(s: string): string[] {
  return [...new Set(
    s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .split(/[^a-z0-9+#.-]+/).map((w) => w.replace(/^[.-]+|[.-]+$/g, ''))
      .filter((w) => w.length > 1 && !STOP.has(w))
      .map((w) => SYNONYMS[w] ?? w),
  )];
}

/** 0-1: how much of the job title the candidate's title covers, and vice versa. */
function titleSimilarity(job: string[], cand: string[]): number {
  if (!job.length || !cand.length) return 0;
  const inter = job.filter((t) => cand.includes(t)).length;
  if (!inter) return 0;
  return 0.6 * (inter / job.length) + 0.4 * (inter / cand.length);
}

const LEVEL_TO_SENIORITY: Record<Level, Seniority> = { student: 'intern', junior: 'junior', mid: 'mid', senior: 'senior', manager: 'lead' };

function seniorityFromYears(years: number | null): Seniority | null {
  if (years === null) return null;
  if (years < 1) return 'intern';
  if (years < 3) return 'junior';
  if (years < 6) return 'mid';
  if (years < 10) return 'senior';
  return 'lead';
}

type Source = Pick<ResumeData, 'personal' | 'summary' | 'experience' | 'education' | 'skillGroups' | 'certifications'> & { meta?: ResumeData['meta'] };

/** The candidate behind a CV or the master profile. */
export function candidateFrom(src: Source | ProfileData, opts: { country: string; targetRole?: string; level?: Level }): Candidate {
  const exps = sortReverseChronological(src.experience);
  const target = (opts.targetRole || ('meta' in src && src.meta?.targetRole) || '').trim();
  const titles = [...new Set([target, src.personal.title, ...exps.slice(0, 3).map((e) => e.role)].map((t) => t.trim()).filter(Boolean))];
  const listed = src.skillGroups.flatMap((g) => g.skills);
  const text = [src.personal.title, src.summary, ...exps.map((e) => `${e.role} ${e.description}`), ...src.certifications.map((c) => c.name), ...listed].join('\n');
  const skills = [...new Set([...extractSkills(text), ...listed.map((s) => s.trim()).filter(Boolean)])];
  const categories = [...new Set(titles.slice(0, 3).map((t) => classify(blank(t, exps[0]?.description ?? '')).category).filter((c) => c !== 'other'))];
  const level = opts.level ?? ('meta' in src ? src.meta?.level : undefined);
  const seniority = seniorityFromYears(totalYearsOfExperience(exps)) ?? (level ? LEVEL_TO_SENIORITY[level] : 'mid');
  return { titles, skills, categories, seniority, country: opts.country, city: src.personal.city.trim() };
}

const blank = (title: string, description: string) => ({
  id: 'cand', title, company: '', location: '', country: '', description, url: '', source: '', postedAt: null, salary: null, employmentType: null, remote: null, tags: [],
});

const R = {
  it: {
    title: (t: string) => `Il titolo corrisponde a ${t}`,
    titleNear: 'Ruolo affine al tuo',
    skills: (n: number, list: string) => `${n} tue competenze richieste: ${list}`,
    level: 'Livello adatto alla tua esperienza',
    levelUp: 'Un passo avanti rispetto al tuo livello',
    city: 'Nella tua città',
    remote: 'Da remoto',
    category: 'Nel tuo settore',
  },
  en: {
    title: (t: string) => `Title matches ${t}`,
    titleNear: 'Close to your role',
    skills: (n: number, list: string) => `${n} of your skills asked for: ${list}`,
    level: 'Right level for your experience',
    levelUp: 'One step up from your level',
    city: 'In your city',
    remote: 'Remote',
    category: 'In your field',
  },
} satisfies Record<Locale, unknown>;

const lower = (a: string[]) => new Set(a.map((s) => s.toLowerCase()));

export function matchJob(job: Job, c: Candidate, locale: Locale): Match {
  const r = R[locale];
  const reasons: string[] = [];
  const jt = titleTokens(job.title);

  // Title, 35: the best of the candidate's titles, target role weighted highest.
  let best = 0, bestTitle = '';
  c.titles.forEach((t, i) => {
    const s = titleSimilarity(jt, titleTokens(t)) * (i === 0 ? 1 : 0.85);
    if (s > best) { best = s; bestTitle = t; }
  });
  const title = Math.round(best * 35);
  if (best >= 0.6) reasons.push(r.title(bestTitle));
  else if (best >= 0.3) reasons.push(r.titleNear);

  // Skills, 30: share of what the job asks for that the candidate has.
  const have = lower(c.skills);
  const matchedSkills = job.skills.filter((s) => have.has(s.toLowerCase()));
  const missingSkills = job.skills.filter((s) => !have.has(s.toLowerCase())).slice(0, 8);
  const asked = Math.min(Math.max(job.skills.length, 1), 8);
  const skills = job.skills.length ? Math.round(Math.min(1, matchedSkills.length / asked) * 30) : 12;
  if (matchedSkills.length) reasons.push(r.skills(matchedSkills.length, matchedSkills.slice(0, 4).join(', ')));

  // Field, 10.
  const category = c.categories.includes(job.category) ? 10 : 0;
  if (category && best < 0.3) reasons.push(r.category);

  // Level, 15: same level best, one step up still good, far off is not.
  const d = SENIORITIES.indexOf(job.seniority) - SENIORITIES.indexOf(c.seniority);
  const level = d === 0 ? 15 : d === 1 ? 11 : d === -1 ? 8 : Math.abs(d) === 2 ? 3 : 0;
  if (d === 0) reasons.push(r.level);
  else if (d === 1) reasons.push(r.levelUp);

  // Place, 10.
  const sameCity = c.city && job.location.toLowerCase().includes(c.city.toLowerCase());
  const place = job.workMode === 'remote' ? 9 : sameCity ? 10 : job.country === c.country ? 6 : 2;
  if (sameCity) reasons.push(r.city);
  else if (job.workMode === 'remote') reasons.push(r.remote);

  // Without any title or skill overlap, nothing else can make it a match.
  const relevant = best > 0 || matchedSkills.length > 0 || category > 0;
  const score = relevant ? Math.min(100, title + skills + category + level + place) : Math.min(25, level + place);
  return { score, reasons: reasons.slice(0, 4), matchedSkills, missingSkills };
}

const ATS = /greenhouse|lever|ashby|usajobs/i;

/** Market heat of each job, partly relative to the rest of the results. */
export function hotScores(jobs: Job[], now = Date.now()): number[] {
  const byCat = new Map<JobCategory, number>();
  for (const j of jobs) byCat.set(j.category, (byCat.get(j.category) ?? 0) + 1);
  const maxCat = Math.max(1, ...byCat.values());
  return jobs.map((j) => {
    const days = j.postedAt ? (now - new Date(j.postedAt).getTime()) / 86_400_000 : 30;
    const fresh = days <= 1 ? 40 : days <= 3 ? 33 : days <= 7 ? 25 : days <= 14 ? 15 : days <= 30 ? 7 : 0;
    const salary = j.annualSalary ? 15 : 0;
    const boards = j.sources.length >= 3 ? 15 : j.sources.length === 2 ? 10 : 0;
    const direct = j.sources.some((s) => ATS.test(s)) ? 10 : 0;
    const demand = Math.round(((byCat.get(j.category) ?? 0) / maxCat) * 15);
    const remote = j.workMode === 'remote' ? 5 : 0;
    return Math.min(100, fresh + salary + boards + direct + demand + remote);
  });
}

export type Sort = 'match' | 'hot' | 'recent' | 'salary';

export function rank(jobs: Job[], c: Candidate | null, locale: Locale, sort: Sort): RankedJob[] {
  const hot = hotScores(jobs);
  const ranked: RankedJob[] = jobs.map((j, i) => ({ ...j, hot: hot[i], match: c ? matchJob(j, c, locale) : null }));
  const time = (j: RankedJob) => (j.postedAt ? new Date(j.postedAt).getTime() : 0);
  const pay = (j: RankedJob) => j.annualSalary?.max ?? j.annualSalary?.min ?? 0;
  const key: Record<Sort, (j: RankedJob) => number> = {
    match: (j) => (j.match ? j.match.score * 0.75 + j.hot * 0.25 : j.hot),
    hot: (j) => j.hot + (j.match ? j.match.score * 0.15 : 0),
    recent: time,
    salary: pay,
  };
  return ranked.sort((a, b) => key[sort](b) - key[sort](a));
}

export type Filters = {
  category?: JobCategory[];
  seniority?: Seniority[];
  workMode?: Job['workMode'][];
  employmentType?: Job['employmentType'][];
  salaryMin?: number;
  postedWithin?: number; // days
};

export function applyFilters(jobs: Job[], f: Filters, now = Date.now()): Job[] {
  return jobs.filter((j) =>
    (!f.category?.length || f.category.includes(j.category)) &&
    (!f.seniority?.length || f.seniority.includes(j.seniority)) &&
    (!f.workMode?.length || f.workMode.includes(j.workMode)) &&
    (!f.employmentType?.length || f.employmentType.includes(j.employmentType)) &&
    (!f.salaryMin || (j.annualSalary?.max ?? j.annualSalary?.min ?? 0) >= f.salaryMin) &&
    (!f.postedWithin || (j.postedAt !== null && now - new Date(j.postedAt).getTime() <= f.postedWithin * 86_400_000)));
}

export type { Facets };
