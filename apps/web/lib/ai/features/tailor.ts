import 'server-only';
import { z } from 'zod';
import { aiObject } from '../model';
import { tailorPrompt, tailorSystem } from '../prompts/tailor';
import {
  buildAllowedNumbers,
  buildSourceStems,
  cleanSkillCategories,
  cumulativeYears,
  hasFirstPerson,
  inventedNumbers,
  metricsFirst,
  sortReverseChronological,
  totalYearsOfExperience,
  wordCount,
} from '../cvStandard';
import {
  CvLangSchema,
  ResumeInput,
  bulletsToDescription,
  clamp,
  cleanBullets,
  deepStripEmoji,
  leanResume,
  resumeHaystack,
  stripEmoji,
  toSkillGroups,
  toSourceExperiences,
} from '../shared';
import { HttpError } from '@/lib/api';
import type { ResumeData } from '@/lib/resume/schema';

/* Resume + job description -> tailored resume, match score, missing keywords
   and a short change list. Nothing is saved here; the client decides. */

const TailorOutput = z.object({
  title: z.string(),
  summary: z.string(),
  experience: z.array(z.object({ id: z.string(), relevance: z.enum(['high', 'medium', 'low']), bullets: z.array(z.string()) })),
  skillGroups: z.array(z.object({ name: z.string(), skills: z.array(z.string()) })),
  matchScore: z.number(),
  missingKeywords: z.array(z.string()),
  changes: z.array(z.string()),
});

export const TailorRequest = z.object({
  resume: ResumeInput,
  jobDescription: z.string().trim().min(50, "Descrizione dell'offerta troppo corta (minimo 50 caratteri)").max(20_000),
  lang: CvLangSchema.optional(),
  uiLang: CvLangSchema.default('IT'),
});
export type TailorRequest = z.input<typeof TailorRequest>;
export type TailorResponse = { resume: ResumeData; matchScore: number; missingKeywords: string[]; changes: string[] };

const CAP = { high: 6, medium: 3, low: 2 } as const;

/** A skill is kept only if the CV evidences it (same word or same stem). */
function evidenced(skill: string, haystack: string, stems: Set<string>): boolean {
  const s = skill.toLowerCase();
  if (haystack.includes(s)) return true;
  const st = [...buildSourceStems(skill)];
  return st.length > 0 && st.every((x) => stems.has(x));
}

export async function tailorResume(input: z.infer<typeof TailorRequest>, signal?: AbortSignal): Promise<TailorResponse> {
  const { resume, uiLang } = input;
  const lang = input.lang ?? resume.lang;
  const exps = toSourceExperiences(resume);
  if (!exps.length && !resume.summary.trim()) throw new HttpError(400, 'EMPTY_CV', 'Il CV è ancora vuoto.');

  const lean = leanResume(resume);
  const sourceJson = JSON.stringify({ ...lean, facts: { yearsByRecentRoles: cumulativeYears(exps) } }, null, 1);
  const raw = deepStripEmoji(
    await aiObject(TailorOutput, tailorSystem(lang, uiLang), tailorPrompt(input.jobDescription.slice(0, 8000), sourceJson), {
      temperature: 0.4,
      maxOutputTokens: 8000,
      signal,
    }),
  );

  // Numbers may only come from the CV (never from the job ad).
  const allowed = buildAllowedNumbers(sourceJson, {
    yearsOfExperience: totalYearsOfExperience(exps),
    yearsByRecentRoles: cumulativeYears(exps),
    currentRole: null,
    bulletCaps: {},
  });

  const byId = new Map(raw.experience.map((e) => [e.id.trim(), e]));
  const experience = sortReverseChronological(resume.experience).map((e) => {
    const out = byId.get(e.id);
    if (!e.description.trim() || !out) return e;
    const supported = Math.max(1, Math.ceil(wordCount(e.description) / 12));
    const bullets = cleanBullets(out.bullets)
      .slice(0, Math.min(CAP[out.relevance], supported))
      .filter((b) => !inventedNumbers(b, allowed).length && !hasFirstPerson(b, lang));
    return bullets.length ? { ...e, description: bulletsToDescription(metricsFirst(bullets)) } : e;
  });

  // Summary: sentences with invented numbers are dropped; fall back to the original.
  let summary = stripEmoji(raw.summary).trim().replace(/\s*\n+\s*/g, ' ');
  const badNums = inventedNumbers(summary, allowed);
  if (badNums.length) summary = summary.split(/(?<=[.!?])\s+/).filter((s) => !badNums.some((n) => s.includes(n))).join(' ');
  if (!summary || hasFirstPerson(summary, lang)) summary = resume.summary;

  // Skills: only what the CV evidences; the rest is reported as missing.
  const haystack = resumeHaystack(resume);
  const stems = buildSourceStems(haystack);
  const missing = new Set(raw.missingKeywords.map((k) => k.trim()).filter(Boolean));
  const groups = raw.skillGroups.map((g) => ({
    name: g.name,
    skills: g.skills.filter((s) => {
      const ok = evidenced(s, haystack, stems);
      if (!ok && s.trim()) missing.add(s.trim());
      return ok;
    }),
  }));
  const cleaned = cleanSkillCategories(groups, resume.languages.map((l) => l.name));
  const skillGroups = cleaned.length ? toSkillGroups(cleaned, resume.skillGroups) : resume.skillGroups;

  const title = stripEmoji(raw.title).trim().replace(/^["'“]+|["'”]+$/g, '');
  const tailored: ResumeData = {
    ...resume,
    lang,
    personal: { ...resume.personal, title: title && wordCount(title) <= 7 ? title.slice(0, 120) : resume.personal.title },
    summary,
    experience,
    education: sortReverseChronological(resume.education),
    skillGroups,
    skills: cleaned.length ? skillGroups.flatMap((g) => g.skills) : resume.skills,
  };

  return {
    resume: tailored,
    matchScore: clamp(raw.matchScore),
    missingKeywords: [...missing].map((k) => k.slice(0, 80)).slice(0, 12),
    // Users read these: drop lines that leak schema names or scoring internals.
    changes: raw.changes
      .map((c) => c.trim())
      .filter((c) => c && !/skillGroups|matchScore|missingKeywords|relevance|\bJSON\b|\bkeyword|AZIONE\s*\+/i.test(c))
      .slice(0, 6),
  };
}
