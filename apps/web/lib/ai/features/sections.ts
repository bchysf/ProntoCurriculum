import 'server-only';
import { z } from 'zod';
import { aiObject } from '../model';
import { buildAllowedNumbers, inventedNumbers, sortReverseChronological, wordCount } from '../cvStandard';
import { LANG_NAMES_IT, ResumeInput, allSkills, cleanBullets, resumeHaystack, stripEmoji, withRules } from '../shared';
import { cleanSkillCategories } from '../cvStandard';
import { rewriteField } from './optimize';
import { HttpError } from '@/lib/api';
import { cefrOf, criteriaFor, isSoftSkill, targetRoleOf, type Criterion, type SectionTarget } from '@/lib/resume/criteria';
import { applySectionPatch, sectionText, type SectionPatch, type SectionResult } from '@/lib/resume/sectionPatch';
import type { CvLang, ResumeData } from '@/lib/resume/schema';

/* Section-by-section optimisation. Each section is rewritten on its own,
   against its own criteria (lib/resume/criteria.ts): the model is told which
   criteria fail, the code checks the result, and a rewrite that scores worse
   than the original is not offered. Nothing here invents facts: numbers must
   already be in the CV, skills must be evidenced by it. */

export const OptimizeSectionRequest = z.object({
  resume: ResumeInput,
  target: z.object({
    kind: z.enum(['title', 'summary', 'experience', 'education', 'skills', 'languages', 'certifications']),
    id: z.string().max(100).optional(),
  }),
  instruction: z.string().max(300).optional(),
});
export type OptimizeSectionRequest = z.input<typeof OptimizeSectionRequest>;

// What each failing criterion asks of the model, in plain words.
const ASK: Partial<Record<Criterion['id'], string>> = {
  present: 'the section is empty: write it from the facts in the CV',
  short: 'keep it to 2-6 words',
  noCliche: 'remove cliches and filler words',
  onTarget: 'aim it at the target role, using wording the target role is known by',
  length: 'between 45 and 75 words',
  sentences: '3 to 4 sentences',
  noFirstPerson: 'no first person, impersonal style',
  proof: 'name the strongest concrete proof from the CV (a tool, a result, a figure that is already in the CV)',
  bullets: 'write it as bullet points, one per line',
  cap: 'fewer bullets: keep only the strongest',
  bulletLength: 'each bullet 10-25 words',
  actionVerbs: 'start every bullet with a strong action verb; no duty phrasing ("responsible for")',
  variedVerbs: 'do not start two bullets with the same verb',
  concise: 'at most two short lines per entry',
  count: 'between 9 and 15 skills in total',
  grouped: 'split into 2-4 named groups',
  noSoft: 'hard skills only: no generic soft skills',
  evidenced: 'only skills the experience and education actually show',
};

function instructionFor(failing: Criterion[], role: string, user?: string): string {
  const asks = failing.filter((c) => c.fix === 'ai').map((c) => ASK[c.id]).filter(Boolean);
  return [
    role ? `Target role: ${role}.` : '',
    asks.length ? `Fix: ${asks.join('; ')}.` : 'Polish it: sharper verbs, fewer words, same facts.',
    user?.trim() ? `The user also asks: ${user.trim()}` : '',
  ].filter(Boolean).join(' ').slice(0, 600);
}

// Typographic leftovers from the model: non-breaking hyphens and spaces, "22 %".
function tidy(s: string, lang: CvLang): string {
  const out = s.replace(/[‐‑]/g, '-').replace(/[  ]/g, ' ');
  return lang === 'FR' ? out : out.replace(/(\d) %/g, '$1%');
}
function tidyPatch(p: SectionPatch, lang: CvLang): SectionPatch {
  switch (p.kind) {
    case 'title': return { ...p, title: tidy(p.title, lang) };
    case 'summary': return { ...p, summary: tidy(p.summary, lang) };
    case 'experience': return { ...p, description: tidy(p.description, lang) };
    case 'education': return { ...p, items: p.items.map((i) => ({ ...i, description: tidy(i.description, lang) })) };
    case 'skills': return { ...p, groups: p.groups.map((g) => ({ name: tidy(g.name, lang), skills: g.skills.map((x) => tidy(x, lang)) })) };
    default: return p;
  }
}

const GROUP_EXAMPLES: Record<CvLang, string> = {
  IT: '"Strumenti", "Metodi", "Settore"', EN: '"Tools", "Methods", "Domain"', FR: '"Outils", "Méthodes", "Secteur"',
  DE: '"Tools", "Methoden", "Branche"', ES: '"Herramientas", "Métodos", "Sector"', PT: '"Ferramentas", "Métodos", "Setor"',
};

const NATIVE: Record<CvLang, string> = { IT: 'Madrelingua', EN: 'Native', FR: 'Langue maternelle', DE: 'Muttersprache', ES: 'Nativo', PT: 'Nativo' };

export async function optimizeSection(input: z.infer<typeof OptimizeSectionRequest>, signal?: AbortSignal): Promise<SectionResult> {
  const { resume, target } = input;
  const t: SectionTarget = target.id ? { kind: target.kind, id: target.id } : { kind: target.kind };
  const before = criteriaFor(resume, t);
  const failing = before.filter((c) => !c.ok);
  const role = targetRoleOf(resume);
  const instruction = instructionFor(failing, resume.meta.targetRole.trim() ? role : '', input.instruction);
  const patch = tidyPatch(await build(resume, t, instruction, signal), resume.lang);
  const after = criteriaFor(applySectionPatch(resume, patch), t);
  // A rewrite that meets fewer criteria than the original is not an improvement.
  const worse = after.filter((c) => c.ok).length < before.filter((c) => c.ok).length;
  const finalPatch = worse ? identity(resume, t) : patch;
  const changed = sectionText(applySectionPatch(resume, finalPatch), t).trim() !== sectionText(resume, t).trim();
  return { target: t, patch: finalPatch, changed };
}

function identity(d: ResumeData, t: SectionTarget): SectionPatch {
  switch (t.kind) {
    case 'title': return { kind: 'title', title: d.personal.title };
    case 'summary': return { kind: 'summary', summary: d.summary };
    case 'experience': return { kind: 'experience', id: t.id!, description: d.experience.find((e) => e.id === t.id)?.description ?? '' };
    case 'education': return { kind: 'education', items: [], order: d.education.map((e) => e.id) };
    case 'skills': return { kind: 'skills', groups: d.skillGroups.map((g) => ({ name: g.name, skills: g.skills })) };
    case 'languages': return { kind: 'languages', items: [] };
    case 'certifications': return { kind: 'certifications', items: d.certifications };
  }
}

async function build(resume: ResumeData, t: SectionTarget, instruction: string, signal?: AbortSignal): Promise<SectionPatch> {
  const lang = resume.lang;
  switch (t.kind) {
    case 'title': {
      const r = await rewriteField({ field: 'title', resume, mode: 'improve', instruction }, signal);
      return { kind: 'title', title: 'text' in r ? r.text : resume.personal.title };
    }
    case 'summary': {
      const r = await rewriteField({ field: 'summary', resume, mode: 'improve', instruction }, signal);
      return { kind: 'summary', summary: 'text' in r ? r.text : resume.summary };
    }
    case 'experience': {
      const exp = resume.experience.find((e) => e.id === t.id);
      if (!exp) throw new HttpError(400, 'EXPERIENCE_NOT_FOUND');
      if (!exp.description.trim()) return { kind: 'experience', id: exp.id, description: '' };
      const r = await rewriteField({ field: 'experience', resume, experienceId: exp.id, mode: 'improve', instruction }, signal);
      return { kind: 'experience', id: exp.id, description: 'text' in r ? r.text : exp.description };
    }
    case 'education':
      return education(resume, instruction, signal);
    case 'skills':
      return skills(resume, instruction, signal);
    case 'languages':
      return {
        kind: 'languages',
        items: resume.languages.map((l) => {
          const c = cefrOf(l.level);
          return { id: l.id, level: c === 'native' ? NATIVE[lang] : c ?? l.level };
        }),
      };
    case 'certifications': {
      const seen = new Set<string>();
      const items = resume.certifications
        .map((c) => ({ ...c, name: c.name.trim(), issuer: c.issuer.trim(), date: c.date.trim() }))
        .filter((c) => c.name && !seen.has(c.name.toLowerCase()) && seen.add(c.name.toLowerCase()));
      return { kind: 'certifications', items: sortReverseChronological(items.map((c) => ({ ...c, from: c.date, to: c.date }))).map(({ from: _f, to: _t, ...c }) => c) };
    }
  }
}

async function education(resume: ResumeData, instruction: string, signal?: AbortSignal): Promise<SectionPatch> {
  const order = sortReverseChronological(resume.education).map((e) => e.id);
  const long = resume.education.filter((e) => wordCount(e.description) > 45);
  if (!long.length) return { kind: 'education', items: [], order };
  const lang = LANG_NAMES_IT[resume.lang];
  const out = await aiObject(
    z.object({ items: z.array(z.object({ id: z.string(), description: z.string() })) }),
    withRules(`You edit the education section of a CV, in ${lang}. For each entry, shorten the description to at most two short lines (max 35 words): keep the thesis topic, honours, relevant courses or projects; drop generic filler. Never add facts, numbers or courses that are not in the original. Keep the language of the CV (${lang}). Return every id you were given. ${instruction}`),
    JSON.stringify(long.map((e) => ({ id: e.id, degree: e.degree, institution: e.institution, description: e.description }))),
    { temperature: 0.3, maxOutputTokens: 2000, signal },
  );
  const allowed = buildAllowedNumbers(JSON.stringify(long), { yearsOfExperience: null, yearsByRecentRoles: {}, currentRole: null, bulletCaps: {} });
  const items = out.items
    .filter((i) => long.some((e) => e.id === i.id))
    .map((i) => ({ id: i.id, description: stripEmoji(i.description).trim() }))
    .filter((i) => i.description && !inventedNumbers(i.description, allowed).length && wordCount(i.description) <= 45);
  return { kind: 'education', items, order };
}

async function skills(resume: ResumeData, instruction: string, signal?: AbortSignal): Promise<SectionPatch> {
  const existing = allSkills(resume);
  const lang = LANG_NAMES_IT[resume.lang];
  const evidence = {
    targetRole: targetRoleOf(resume),
    existingSkills: existing,
    experience: sortReverseChronological(resume.experience).slice(0, 6).map((e) => ({ role: e.role, company: e.company, description: e.description.slice(0, 1500) })),
    education: resume.education.map((e) => `${e.degree} ${e.description}`.trim()).slice(0, 4),
    certifications: resume.certifications.map((c) => c.name),
  };
  const out = await aiObject(
    z.object({ groups: z.array(z.object({ name: z.string(), skills: z.array(z.string()) })) }),
    withRules(`You rebuild the SKILLS section of a CV, in ${lang}.
Rules:
- 9 to 15 hard skills in total (tools, technologies, methods, domain expertise, certifications-backed skills), 1-4 words each, as a recruiter or an applicant tracking system would search for them.
- 2 to 4 groups with short, specific names written in ${lang} (for example ${GROUP_EXAMPLES[resume.lang]}), most relevant to the target role first.
- Keep every existing skill unless it is a soft skill, a spoken language, a duplicate of another, or clearly irrelevant to the target role. You may add a skill ONLY if the experience, education or certifications clearly show it. Never invent a tool that is not mentioned.
- No soft skills (teamwork, communication...), no spoken languages, no duplicates.
${instruction}`),
    JSON.stringify(evidence),
    { temperature: 0.3, maxOutputTokens: 1500, signal },
  );
  const hay = resumeHaystack(resume);
  const have = new Set(existing.map((s) => s.toLowerCase()));
  // A skill the model added must be evidenced: its words appear in the CV.
  const evidenced = (s: string) => have.has(s.toLowerCase()) || s.toLowerCase().split(/[\s/,-]+/).filter((w) => w.length > 2).every((w) => hay.includes(w));
  const groups = cleanSkillCategories(
    out.groups.map((g) => ({ name: stripEmoji(g.name).trim(), skills: cleanBullets(g.skills).filter((s) => evidenced(s) && !isSoftSkill(s)) })),
    resume.languages.map((l) => l.name),
  );
  if (!groups.length) return { kind: 'skills', groups: resume.skillGroups.map((g) => ({ name: g.name, skills: g.skills })) };
  // An existing skill that names the target role ("E-commerce" for a Head of
  // E-commerce) is never dropped, whatever the model decided.
  const roleWords = targetRoleOf(resume).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2);
  const kept = new Set(groups.flatMap((g) => g.skills.map((x) => x.toLowerCase())));
  const restore = existing.filter((x) => !kept.has(x.toLowerCase()) && !isSoftSkill(x) && roleWords.some((w) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').includes(w)));
  if (restore.length) groups[0] = { ...groups[0], skills: [...restore, ...groups[0].skills] };
  return { kind: 'skills', groups };
}
