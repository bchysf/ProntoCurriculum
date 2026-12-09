/* The job board's shared shapes. Providers return RawJob; the classifier
   turns it into Job (category, seniority, skills, annual salary); the matcher
   adds a Match for the signed-in user. Safe to import on the client. */

export const JOB_CATEGORIES = [
  'software', 'data', 'design', 'product', 'marketing', 'sales', 'customer', 'finance', 'hr', 'legal',
  'operations', 'logistics', 'engineering', 'healthcare', 'education', 'hospitality', 'retail', 'trades',
  'admin', 'science', 'media', 'other',
] as const;
export type JobCategory = (typeof JOB_CATEGORIES)[number];

export const SENIORITIES = ['intern', 'junior', 'mid', 'senior', 'lead', 'executive'] as const;
export type Seniority = (typeof SENIORITIES)[number];

export const WORK_MODES = ['onsite', 'hybrid', 'remote'] as const;
export type WorkMode = (typeof WORK_MODES)[number];

export const EMPLOYMENT_TYPES = ['full-time', 'part-time', 'contract', 'temporary', 'internship'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

/** Countries the board searches, ISO 3166 alpha-2 lower case. */
export const JOB_COUNTRIES = ['us', 'ca', 'gb', 'it', 'de', 'fr', 'es', 'nl', 'ie', 'ch', 'at', 'be', 'pl', 'au'] as const;
export type JobCountry = (typeof JOB_COUNTRIES)[number];

export type Salary = {
  min: number | null;
  max: number | null;
  currency: string; // ISO 4217: USD, CAD, EUR, GBP...
  period: 'year' | 'month' | 'week' | 'day' | 'hour';
};

/** What a provider returns, before classification. Plain text only (no HTML). */
export type RawJob = {
  id: string; // `${provider}:${their id}` — stable across calls
  title: string;
  company: string; // '' when hidden
  location: string; // as the provider wrote it, e.g. "Toronto, ON"
  country: string; // ISO alpha-2 lower case, '' when unknown
  description: string; // plain text, paragraphs separated by \n\n, max ~15000 chars
  url: string; // where the user applies (provider redirect or employer page)
  source: string; // display name, e.g. "Adzuna", "Greenhouse"
  postedAt: string | null; // ISO 8601
  salary: Salary | null;
  employmentType: EmploymentType | null; // only when the provider states it
  remote: WorkMode | null; // only when the provider states it
  tags: string[]; // provider categories/tags, if any
  companyUrl?: string; // employer website, used for the logo
};

export type Job = Omit<RawJob, 'employmentType' | 'remote'> & {
  category: JobCategory;
  seniority: Seniority;
  employmentType: EmploymentType;
  workMode: WorkMode;
  skills: string[]; // normalised skill names found in title + description
  annualSalary: { min: number | null; max: number | null; currency: string } | null;
  sources: string[]; // every board this posting was found on (after dedupe)
  /** Set when a board sends little or no ad text but gives the whole ad on request (Reed, SmartRecruiters). */
  fullTextId?: string;
};

export type Match = {
  score: number; // 0-100
  reasons: string[]; // short, already localised
  matchedSkills: string[];
  missingSkills: string[];
};

export type RankedJob = Job & { match: Match | null; hot: number /* 0-100 */ };

export type Facets = {
  category: Partial<Record<JobCategory, number>>;
  seniority: Partial<Record<Seniority, number>>;
  workMode: Partial<Record<WorkMode, number>>;
  employmentType: Partial<Record<EmploymentType, number>>;
  withSalary: number;
};

export type SearchParams = {
  q: string;
  where: string;
  country: JobCountry;
  page: number;
};

export type ProviderResult = { provider: string; ok: boolean; count: number; ms: number; error?: string };

export type SearchResponse = {
  jobs: RankedJob[];
  facets: Facets;
  total: number;
  providers: ProviderResult[];
  personalised: boolean;
};
