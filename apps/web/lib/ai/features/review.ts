import 'server-only';
import { z } from 'zod';
import { aiObject } from '../model';
import { HR_NORMS } from '../hrNorms';
import { reviewPrompt, reviewSystem } from '../prompts/review';
import { buildAllowedNumbers, cumulativeYears, inventedNumbers, totalYearsOfExperience } from '../cvStandard';
import {
  CvLangSchema,
  ResumeInput,
  allSkills,
  bulletsToDescription,
  clamp,
  cleanBullets,
  deepStripEmoji,
  isReverseChronological,
  leanResume,
  resumeHaystack,
  toSourceExperiences,
} from '../shared';
import { HttpError } from '@/lib/api';
import { newId } from '@/lib/resume/schema';

/* Recruiter-style critique of the whole CV for a target country. Each finding
   may carry a structured change the client can apply in one click; changes
   that would need facts only the user knows come back as advice only. */

const SEVERITIES = ['high', 'medium', 'low'] as const;
const SECTIONS = ['title', 'summary', 'experience', 'skills', 'education', 'languages', 'personal', 'format'] as const;
const CHANGE_TYPES = [
  'none', 'set_title', 'set_summary', 'set_experience_description', 'add_skills', 'remove_skills', 'remove_photo', 'set_privacy_clause', 'sort_experiences',
] as const;

// Flat change object (no unions): portable across structured-output providers.
const ReviewOutput = z.object({
  score: z.number(),
  verdict: z.string(),
  findings: z.array(
    z.object({
      severity: z.enum(SEVERITIES),
      section: z.enum(SECTIONS),
      title: z.string(),
      message: z.string(),
      norm: z.string(),
      fix: z.string(),
      change: z.object({
        type: z.enum(CHANGE_TYPES),
        value: z.string(),
        values: z.array(z.string()),
        experienceId: z.string(),
        flag: z.boolean(),
      }),
    }),
  ),
});
type RawChange = z.infer<typeof ReviewOutput>['findings'][number]['change'];

export type ReviewChange =
  | { type: 'set_title'; value: string }
  | { type: 'set_summary'; value: string }
  | { type: 'set_experience_description'; experienceId: string; value: string }
  | { type: 'add_skills'; values: string[] }
  | { type: 'remove_skills'; values: string[] }
  | { type: 'remove_photo' }
  | { type: 'set_privacy_clause'; value: boolean }
  | { type: 'sort_experiences' };

export type ReviewFinding = {
  id: string;
  severity: (typeof SEVERITIES)[number];
  section: (typeof SECTIONS)[number];
  title: string;
  message: string;
  norm: string;
  fix: string;
  change: ReviewChange | null;
};

export const ReviewRequest = z.object({
  resume: ResumeInput,
  country: z.string().trim().toLowerCase().refine((c) => c in HR_NORMS, 'Paese non supportato'),
  targetRole: z.string().max(120).default(''),
  uiLang: CvLangSchema.default('IT'),
  // Whether the photo is shown on the CV (design setting). Defaults to "a photo is set".
  showPhoto: z.boolean().optional(),
});
export type ReviewRequest = z.input<typeof ReviewRequest>;
export type ReviewResponse = { country: string; countryName: string; score: number; verdict: string; findings: ReviewFinding[] };

export async function reviewResume(input: z.infer<typeof ReviewRequest>, signal?: AbortSignal): Promise<ReviewResponse> {
  const { resume, country, uiLang } = input;
  if (!resume.experience.length && !resume.summary.trim()) throw new HttpError(400, 'EMPTY_CV', 'Il CV è ancora vuoto.');

  const hasPhoto = input.showPhoto ?? !!resume.personal.photo;
  const sorted = isReverseChronological(resume);
  const lean = leanResume(resume);
  const p = resume.personal;
  const cv = {
    title: lean.title,
    summary: lean.summary,
    contacts: { email: !!p.email, phone: !!p.phone, city: p.city, linkedin: !!p.linkedin, birthDate: !!p.birthDate, nationality: p.nationality },
    hasPhoto,
    gdprPrivacyClauseShown: resume.privacyClause,
    experiencesInReverseChronologicalOrder: sorted,
    // As stored (not re-sorted), so the model sees the real order.
    experience: resume.experience.map((e) => ({ id: e.id, role: e.role, company: e.company, city: e.city, from: e.from, to: e.to, description: e.description.slice(0, 2500) })),
    education: lean.education,
    skills: lean.skills,
    languages: lean.languages,
    certifications: lean.certifications,
    otherSections: lean.otherSections,
  };

  const raw = deepStripEmoji(
    await aiObject(ReviewOutput, reviewSystem(country, input.targetRole.trim(), uiLang, resume.lang), reviewPrompt(JSON.stringify(cv)), {
      temperature: 0.3,
      maxOutputTokens: 6000,
      signal,
    }),
  );

  const exps = toSourceExperiences(resume);
  const allowed = buildAllowedNumbers(JSON.stringify(cv), {
    yearsOfExperience: totalYearsOfExperience(exps),
    yearsByRecentRoles: cumulativeYears(exps),
    currentRole: null,
    bulletCaps: {},
  });
  const ctx = { resume, hasPhoto, sorted, allowed, haystack: resumeHaystack(resume), skills: allSkills(resume) };

  const findings = raw.findings
    .slice(0, 10)
    .map((f) => ({
      id: newId(),
      severity: f.severity,
      section: f.section,
      title: f.title.trim(),
      message: f.message.trim(),
      norm: f.norm.trim(),
      fix: f.fix.trim(),
      change: validateChange(f.change, ctx),
    }))
    .filter((f) => f.title || f.message);

  return { country, countryName: HR_NORMS[country].name, score: clamp(raw.score), verdict: raw.verdict.trim(), findings };
}

type Ctx = {
  resume: z.infer<typeof ResumeInput>;
  hasPhoto: boolean;
  sorted: boolean;
  allowed: Set<string>;
  haystack: string;
  skills: string[];
};

function validateChange(c: RawChange, ctx: Ctx): ReviewChange | null {
  const { resume } = ctx;
  const value = c.value.trim();
  const values = c.values.map((v) => v.trim()).filter(Boolean);
  const noNewNumbers = (t: string) => !inventedNumbers(t, ctx.allowed).length;

  switch (c.type) {
    case 'set_title':
      return value && value !== resume.personal.title.trim() ? { type: 'set_title', value: value.slice(0, 120) } : null;
    case 'set_summary':
      return value && value !== resume.summary.trim() && noNewNumbers(value) ? { type: 'set_summary', value: value.slice(0, 1500) } : null;
    case 'set_experience_description': {
      const exp = resume.experience.find((e) => e.id === c.experienceId.trim());
      const bullets = cleanBullets(values);
      if (!exp || !bullets.length || !bullets.every(noNewNumbers)) return null;
      const description = bulletsToDescription(bullets);
      return description !== exp.description.trim() ? { type: 'set_experience_description', experienceId: exp.id, value: description.slice(0, 3000) } : null;
    }
    case 'add_skills': {
      // A skill can only be added if the CV text already mentions it.
      const existing = new Set(ctx.skills.map((s) => s.toLowerCase()));
      const ok = values.filter((s) => !existing.has(s.toLowerCase()) && ctx.haystack.includes(s.toLowerCase()));
      return ok.length ? { type: 'add_skills', values: ok } : null;
    }
    case 'remove_skills': {
      const existing = new Set(ctx.skills.map((s) => s.toLowerCase()));
      const ok = values.filter((s) => existing.has(s.toLowerCase()));
      return ok.length ? { type: 'remove_skills', values: ok } : null;
    }
    case 'remove_photo':
      return ctx.hasPhoto ? { type: 'remove_photo' } : null;
    case 'set_privacy_clause':
      return c.flag !== resume.privacyClause ? { type: 'set_privacy_clause', value: c.flag } : null;
    case 'sort_experiences':
      return ctx.sorted ? null : { type: 'sort_experiences' };
    default:
      return null;
  }
}
