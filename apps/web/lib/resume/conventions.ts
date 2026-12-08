import type { CvLang, Design, Level, ResumeData, SectionKey } from './schema';
import { SECTION_KEYS } from './schema';

/* What a CV should look like for a given market and career stage. The same
   rules lib/ai/hrNorms.ts gives the AI review, turned into defaults the
   editor applies: at creation, and again when the user changes country. */

export type Convention = {
  /** Language a CV for this market is normally written in. */
  lang: CvLang;
  /** Photo: expected, optional, or a reason to discard the CV. */
  photo: 'expected' | 'optional' | 'avoid';
  /** Italian GDPR consent line at the bottom. */
  privacyClause: boolean;
  /** Date of birth and nationality are normal to list. */
  personalDetails: boolean;
  /** Pages a recruiter there expects at most. */
  maxPages: 1 | 2 | 3;
};

const ANGLO: Convention = { lang: 'EN', photo: 'avoid', privacyClause: false, personalDetails: false, maxPages: 2 };
const NORDIC: Convention = { lang: 'EN', photo: 'optional', privacyClause: false, personalDetails: false, maxPages: 2 };
const GULF: Convention = { lang: 'EN', photo: 'expected', privacyClause: false, personalDetails: true, maxPages: 3 };

export const CONVENTIONS: Record<string, Convention> = {
  it: { lang: 'IT', photo: 'optional', privacyClause: true, personalDetails: false, maxPages: 2 },
  gb: ANGLO,
  ie: ANGLO,
  us: { ...ANGLO, maxPages: 1 },
  ca: ANGLO,
  au: { ...ANGLO, maxPages: 3 },
  nz: ANGLO,
  de: { lang: 'DE', photo: 'expected', privacyClause: false, personalDetails: true, maxPages: 2 },
  at: { lang: 'DE', photo: 'expected', privacyClause: false, personalDetails: true, maxPages: 2 },
  ch: { lang: 'DE', photo: 'expected', privacyClause: false, personalDetails: true, maxPages: 2 },
  fr: { lang: 'FR', photo: 'optional', privacyClause: false, personalDetails: false, maxPages: 2 },
  be: { lang: 'FR', photo: 'optional', privacyClause: false, personalDetails: false, maxPages: 2 },
  es: { lang: 'ES', photo: 'optional', privacyClause: false, personalDetails: false, maxPages: 2 },
  pt: { lang: 'PT', photo: 'optional', privacyClause: false, personalDetails: false, maxPages: 2 },
  nl: { lang: 'EN', photo: 'optional', privacyClause: false, personalDetails: false, maxPages: 2 },
  se: NORDIC,
  no: NORDIC,
  dk: NORDIC,
  ae: GULF,
  sa: GULF,
  qa: GULF,
  sg: { lang: 'EN', photo: 'optional', privacyClause: false, personalDetails: false, maxPages: 2 },
};

/** Countries offered in pickers, in a sensible order (not alphabetical: the
 *  likely ones first). Names come from Intl.DisplayNames in the UI language. */
export const COUNTRY_CODES = ['it', 'gb', 'ie', 'de', 'ch', 'at', 'fr', 'be', 'es', 'pt', 'nl', 'se', 'no', 'dk', 'us', 'ca', 'au', 'nz', 'ae', 'sa', 'qa', 'sg'] as const;

export const conventionFor = (country: string): Convention => CONVENTIONS[country] ?? CONVENTIONS.gb;

export function countryName(code: string, locale: string) {
  try {
    return new Intl.DisplayNames([locale], { type: 'region' }).of(code.toUpperCase()) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

/** Students and juniors lead with education; everyone else with experience. */
export function sectionOrderFor(level: Level): SectionKey[] {
  if (level !== 'student' && level !== 'junior') return [...SECTION_KEYS];
  const rest = SECTION_KEYS.filter((k) => k !== 'education' && k !== 'experience');
  return [rest[0], 'education', 'experience', ...rest.slice(1)];
}

/** The parts of a CV and its design that follow from country and level.
 *  Applied when a CV is created, and when the user changes the target country
 *  or level in the editor (the user can still override any of them). */
export function applyConventions(data: ResumeData, design: Design, opts: { country: string; level: Level; lang?: boolean }) {
  const c = conventionFor(opts.country);
  return {
    data: {
      ...data,
      lang: opts.lang ? c.lang : data.lang,
      privacyClause: c.privacyClause,
      meta: { ...data.meta, country: opts.country, level: opts.level },
    },
    design: {
      ...design,
      showPhoto: c.photo !== 'avoid',
      sectionOrder: sectionOrderFor(opts.level),
    },
  };
}
