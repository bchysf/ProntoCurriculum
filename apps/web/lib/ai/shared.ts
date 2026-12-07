import 'server-only';
import { z } from 'zod';
import { CV_LANGS, ResumeDataSchema, newId, type CvLang, type ResumeData } from '@/lib/resume/schema';
import { sortReverseChronological, splitBullets, type OptimizeInputExperience } from './cvStandard';

/* Helpers shared by the AI features: request schemas, language names, the
   no-emoji rule, and the conversions between ResumeData and the lean,
   PII-free view of the CV that is sent to the model. */

export const CvLangSchema = z.enum(CV_LANGS);
export const ResumeInput = ResumeDataSchema;

// Native names for prompts written in Italian ("in italiano", "in inglese (English)").
export const LANG_NAMES_IT: Record<CvLang, string> = {
  IT: 'italiano',
  EN: 'inglese (English)',
  FR: 'francese (Français)',
  DE: 'tedesco (Deutsch)',
  ES: 'spagnolo (Español)',
  PT: 'portoghese (Português)',
};

// Product rule: nothing the model writes may contain emojis.
export const NO_EMOJI_RULE =
  'NEVER output emojis, emoticons, pictographs or decorative symbols of any kind (no stars, sparkles, check marks, arrows used as icons, flags). Plain professional text only.';

/** Appends the no-emoji rule to a system prompt. */
export const withRules = (system: string) => `${system}\n\n${NO_EMOJI_RULE}`;

// Same character classes as scripts/no-emoji.mjs.
const EMOJI_RE = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F1E6}-\u{1F1FF}]/gu;
const KEEP = new Set(['©', '®', '™', '▪', '▫']);

export function stripEmoji(text: string): string {
  return text.replace(EMOJI_RE, (ch) => (KEEP.has(ch) ? ch : '')).replace(/[ \t]{2,}/g, ' ');
}

/** Recursively strips emojis from every string in a JSON-like value. */
export function deepStripEmoji<T>(value: T): T {
  if (typeof value === 'string') return stripEmoji(value) as T;
  if (Array.isArray(value)) return value.map(deepStripEmoji) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, deepStripEmoji(v)])) as T;
  }
  return value;
}

export const clamp = (n: unknown, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(Number(n) || 0)));

export const clip = (s: string | undefined | null, max: number) => (s ?? '').trim().slice(0, max);

/** Bullet list -> description in the ResumeData format (one "- " line per bullet). */
export function bulletsToDescription(bullets: string[]): string {
  return bullets.map((b) => b.trim()).filter(Boolean).map((b) => `- ${b}`).join('\n');
}

/** Normalises model bullets: strips any leading symbol, drops empties. */
export function cleanBullets(bullets: string[]): string[] {
  return bullets.flatMap((b) => splitBullets(stripEmoji(b))).map((b) => b.trim()).filter(Boolean);
}

/** Experiences in the shape cvStandard's checks expect (desc = description). */
export function toSourceExperiences(resume: ResumeData, maxDesc = 2500): OptimizeInputExperience[] {
  return sortReverseChronological(
    resume.experience
      .map((e) => ({
        id: e.id,
        role: clip(e.role, 150),
        company: clip(e.company, 150),
        city: clip(e.city, 100),
        from: clip(e.from, 40),
        to: clip(e.to, 40),
        desc: clip(e.description, maxDesc),
      }))
      .filter((e) => e.role || e.company || e.desc),
  );
}

/** Every skill the candidate listed, flat and de-duplicated. */
export function allSkills(resume: ResumeData): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of [...resume.skills, ...resume.skillGroups.flatMap((g) => g.skills)]) {
    const v = s.trim();
    if (v && !seen.has(v.toLowerCase())) {
      seen.add(v.toLowerCase());
      out.push(v);
    }
  }
  return out;
}

/** Skill groups from the model -> ResumeData skillGroups, reusing ids by name. */
export function toSkillGroups(groups: Array<{ name: string; skills: string[] }>, previous: ResumeData['skillGroups']) {
  const byName = new Map(previous.map((g) => [g.name.trim().toLowerCase(), g.id]));
  return groups.map((g) => ({ id: byName.get(g.name.trim().toLowerCase()) ?? newId(), name: g.name, skills: g.skills }));
}

/** All the text of the CV, lowercased: used to check that a claim is evidenced. */
export function resumeHaystack(resume: ResumeData): string {
  return [
    resume.personal.title,
    resume.summary,
    ...resume.experience.flatMap((e) => [e.role, e.company, e.description]),
    ...resume.education.flatMap((e) => [e.degree, e.institution, e.description]),
    ...resume.certifications.flatMap((c) => [c.name, c.issuer]),
    ...resume.custom.flatMap((c) => c.items.flatMap((i) => [i.title, i.subtitle, i.description])),
    ...allSkills(resume),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

/** Order of experience ids after reverse-chronological sorting. */
export function isReverseChronological(resume: ResumeData): boolean {
  const sorted = sortReverseChronological(resume.experience);
  return sorted.every((e, i) => e.id === resume.experience[i]?.id);
}

/** Lean, PII-free CV for prompts: no photo, no contacts, no birth date. */
export function leanResume(resume: ResumeData) {
  return {
    title: clip(resume.personal.title, 120),
    summary: clip(resume.summary, 2000),
    experience: toSourceExperiences(resume).map(({ id, role, company, city, from, to, desc }) => ({ id, role, company, city, from, to, description: desc })),
    education: sortReverseChronological(resume.education).map((e) => ({
      degree: clip(e.degree, 200),
      institution: clip(e.institution, 200),
      grade: clip(e.grade, 50),
      from: clip(e.from, 40),
      to: clip(e.to, 40),
      description: clip(e.description, 600),
    })),
    skills: allSkills(resume).map((s) => clip(s, 60)).slice(0, 60),
    languages: resume.languages.map((l) => ({ name: clip(l.name, 60), level: clip(l.level, 60) })),
    certifications: resume.certifications.map((c) => ({ name: clip(c.name, 200), issuer: clip(c.issuer, 150), date: clip(c.date, 40) })),
    otherSections: resume.custom.map((c) => ({
      title: clip(c.title, 100),
      items: c.items.map((i) => ({ title: clip(i.title, 150), subtitle: clip(i.subtitle, 150), description: clip(i.description, 600) })),
    })),
  };
}
