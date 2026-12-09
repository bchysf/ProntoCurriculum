import { z } from 'zod';

/* The resume document. One shape shared by the editor, the templates, the
   PDF/DOCX exporters and the AI routes (as structured-output schema). */

export const CV_LANGS = ['IT', 'EN', 'FR', 'DE', 'ES', 'PT'] as const;
export type CvLang = (typeof CV_LANGS)[number];

const id = z.string().min(1);

export const ExperienceSchema = z.object({
  id,
  role: z.string(),
  company: z.string(),
  city: z.string().default(''),
  from: z.string().default(''),
  to: z.string().default(''),
  // Explicit "still here": an empty `to` alone no longer means "present".
  current: z.boolean().default(false),
  // One bullet per line. Lines starting without "- " are kept as prose.
  description: z.string().default(''),
  // Id of the profile item this was copied from ('' when written in the CV).
  originId: z.string().default(''),
});

export const EducationSchema = z.object({
  id,
  degree: z.string(),
  institution: z.string(),
  city: z.string().default(''),
  from: z.string().default(''),
  to: z.string().default(''),
  current: z.boolean().default(false),
  grade: z.string().default(''),
  description: z.string().default(''),
  originId: z.string().default(''),
});

export const LanguageSchema = z.object({
  id,
  name: z.string(),
  level: z.string().default(''), // free text or CEFR (A1..C2, Madrelingua)
});

export const CertificationSchema = z.object({
  id,
  name: z.string(),
  issuer: z.string().default(''),
  date: z.string().default(''),
});

export const SkillGroupSchema = z.object({
  id,
  name: z.string(),
  skills: z.array(z.string()),
});

export const CustomSectionSchema = z.object({
  id,
  title: z.string(),
  items: z.array(z.object({ id, title: z.string(), subtitle: z.string().default(''), date: z.string().default(''), description: z.string().default('') })),
});

export const LEVELS = ['student', 'junior', 'mid', 'senior', 'manager'] as const;
export type Level = (typeof LEVELS)[number];

/* What the CV is for: drives conventions (photo, privacy clause, section
   order, length) and the advice the checks and the AI give. */
export const ResumeMetaSchema = z.object({
  level: z.enum(LEVELS).default('mid'),
  // ISO 3166 alpha-2, lower case ('it', 'gb', 'de'...). '' = not chosen.
  country: z.string().max(2).default(''),
  // The role this CV is aimed at. Set in the wizard, the editor or by the
  // assistant; the optimiser and the job matcher write towards it.
  targetRole: z.string().max(120).default(''),
});
export type ResumeMeta = z.infer<typeof ResumeMetaSchema>;

export const ResumeDataSchema = z.object({
  version: z.literal(1).default(1),
  lang: z.enum(CV_LANGS).default('IT'),
  personal: z.object({
    firstName: z.string().default(''),
    lastName: z.string().default(''),
    title: z.string().default(''),
    email: z.string().default(''),
    phone: z.string().default(''),
    city: z.string().default(''),
    linkedin: z.string().default(''),
    website: z.string().default(''),
    photo: z.string().default(''), // data URL or https URL
    birthDate: z.string().default(''), // Europass / PA only
    nationality: z.string().default(''),
  }),
  summary: z.string().default(''),
  experience: z.array(ExperienceSchema).default([]),
  education: z.array(EducationSchema).default([]),
  // Derived: always the flattened, de-duplicated skillGroups (see
  // normaliseResume). Edit skillGroups; this exists for readers that want a
  // flat list (AI prompts, checks).
  skills: z.array(z.string()).default([]),
  // The one source of truth for skills. A single group with an empty name
  // renders as a plain list.
  skillGroups: z.array(SkillGroupSchema).default([]),
  languages: z.array(LanguageSchema).default([]),
  certifications: z.array(CertificationSchema).default([]),
  custom: z.array(CustomSectionSchema).default([]),
  // GDPR authorisation clause (Italian CVs). Off for non-EU applications.
  privacyClause: z.boolean().default(true),
  meta: ResumeMetaSchema.default({ level: 'mid', country: '', targetRole: '' }),
});
export type ResumeData = z.infer<typeof ResumeDataSchema>;
export type Experience = z.infer<typeof ExperienceSchema>;
export type Education = z.infer<typeof EducationSchema>;
export type SkillGroup = z.infer<typeof SkillGroupSchema>;
export type Language = z.infer<typeof LanguageSchema>;
export type Certification = z.infer<typeof CertificationSchema>;
export type CustomSection = z.infer<typeof CustomSectionSchema>;

/* The master profile: everything about the person, from which every CV is
   assembled. Same item shapes as a CV, so the editor forms work on both. */
export const ProfileDataSchema = ResumeDataSchema.pick({
  personal: true,
  summary: true,
  experience: true,
  education: true,
  skillGroups: true,
  languages: true,
  certifications: true,
  custom: true,
});
export type ProfileData = z.infer<typeof ProfileDataSchema>;
export const emptyProfile = (): ProfileData => ProfileDataSchema.parse({ personal: {} });

export const SECTION_KEYS = ['summary', 'experience', 'education', 'skills', 'languages', 'certifications', 'custom'] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export const ACCENTS = ['cobalt', 'coral', 'saffron', 'teal', 'violet', 'ink', 'forest', 'burgundy'] as const;
export type Accent = (typeof ACCENTS)[number];

export const FONT_PAIRS = ['satoshi', 'inter', 'source-serif', 'lora', 'ibm-plex', 'dm-sans'] as const;
export type FontPair = (typeof FONT_PAIRS)[number];

export const DesignSchema = z.object({
  template: z.string().default('aurora'),
  accent: z.enum(ACCENTS).default('cobalt'),
  font: z.enum(FONT_PAIRS).default('satoshi'),
  density: z.enum(['airy', 'normal', 'compact']).default('normal'),
  fontScale: z.number().min(0.8).max(1.2).default(1),
  showPhoto: z.boolean().default(true),
  sectionOrder: z.array(z.enum(SECTION_KEYS)).default([...SECTION_KEYS]),
  hidden: z.array(z.enum(SECTION_KEYS)).default([]),
});
export type Design = z.infer<typeof DesignSchema>;

export const emptyResume = (lang: CvLang = 'IT'): ResumeData => ResumeDataSchema.parse({ lang, personal: {} });
export const defaultDesign = (): Design => DesignSchema.parse({});

export const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2);
