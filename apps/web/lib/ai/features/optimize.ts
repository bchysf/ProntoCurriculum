import 'server-only';
import { z } from 'zod';
import { aiObject, aiText } from '../model';
import {
  buildAllowedNumbers,
  buildSourceStems,
  bulletCapFor,
  cleanSkillCategories,
  cumulativeYears,
  findCliches,
  hasFirstPerson,
  inventedNumbers,
  metricsFirst,
  paddingStart,
  sortReverseChronological,
  sourceOverlap,
  splitBullets,
  totalYearsOfExperience,
  unsupportedSentences,
  wordCount,
  type OptimizeFacts,
  type OptimizeInputExperience,
} from '../cvStandard';
import * as P from '../prompts/optimize';
import {
  CvLangSchema,
  ResumeInput,
  allSkills,
  bulletsToDescription,
  cleanBullets,
  deepStripEmoji,
  leanResume,
  stripEmoji,
  toSkillGroups,
  toSourceExperiences,
} from '../shared';
import { HttpError } from '@/lib/api';
import type { CvLang, ResumeData } from '@/lib/resume/schema';

/* Whole-CV rewrite. Design rule kept from the old backend: the model writes,
   the code verifies. Every draft is checked against the gold standard
   (invented numbers, padding, first person, cliches, caps), gets one targeted
   repair pass, and whatever is still unbacked is cut before it ships. */

// Model-facing schema: every field required, no defaults, no bounds (bounds
// are enforced in code so a slightly-off answer is repaired, not rejected).
const OptimizeOutput = z.object({
  title: z.string(),
  summary: z.string(),
  experience: z.array(z.object({ id: z.string(), bullets: z.array(z.string()) })),
  skillGroups: z.array(z.object({ name: z.string(), skills: z.array(z.string()) })),
});
type OptimizeOutput = z.infer<typeof OptimizeOutput>;

type Draft = {
  title: string;
  summary: string;
  experience: Array<{ id: string; bullets: string[] }>;
  skillGroups: Array<{ name: string; skills: string[] }>;
};

type Assessment = {
  draft: Draft;
  issues: string[];
  badBullets: Map<string, Set<number>>;
  padded: Map<string, Map<number, number>>;
  summaryBadNumbers: string[];
};

type Ctx = {
  lang: CvLang;
  exps: OptimizeInputExperience[];
  facts: OptimizeFacts;
  allowed: Set<string>;
  sourceStems: Set<string>;
  original: { title: string; summary: string; skillGroups: Array<{ name: string; skills: string[] }> };
  cvLanguages: string[];
};

function assess(out: OptimizeOutput, ctx: Ctx): Assessment {
  const { lang, exps, facts, allowed, sourceStems, original, cvLanguages } = ctx;
  const issues: string[] = [];
  const badBullets = new Map<string, Set<number>>();
  const padded = new Map<string, Map<number, number>>();
  // Skip the padding check when the output is a translation of the source.
  const checkPadding = sourceOverlap(out.experience.map((e) => e.bullets.join(' ')), sourceStems) >= 0.35;

  let title = stripEmoji(out.title).trim().replace(/^["'“]+|["'”]+$/g, '').slice(0, 80);
  if (!title || wordCount(title) > 7) title = original.title;

  const summary = stripEmoji(out.summary).trim().replace(/\s*\n+\s*/g, ' ').slice(0, 1200);
  const sw = wordCount(summary);
  const summaryBadNumbers = inventedNumbers(summary, allowed);
  if (!summary) issues.push('summary: missing.');
  else {
    if (sw < 35 || sw > 85) issues.push(`summary: ${sw} words - must be 45-75 words in 3-4 sentences.`);
    const sentences = summary.split(/(?<=[.!?])\s+/).filter(Boolean).length;
    if (sentences > 4) issues.push(`summary: ${sentences} sentences - use 3-4; keep identity, core expertise and the strongest proof point, drop duty lists.`);
    if (summaryBadNumbers.length) issues.push(`summary: contains numbers not present in the source (${summaryBadNumbers.join(', ')}) - remove them.`);
    if (hasFirstPerson(summary, lang)) issues.push('summary: uses first person - rewrite impersonally.');
    const c = findCliches(summary, lang);
    if (c.length) issues.push(`summary: cliches/filler (${c.join(', ')}) - replace with concrete content.`);
  }

  const byId = new Map(out.experience.map((e) => [e.id.trim(), cleanBullets(e.bullets)]));
  const experience = exps.map((src) => {
    const srcBullets = splitBullets(src.desc);
    if (!src.desc.trim()) return { id: src.id, bullets: [] };
    const produced = byId.get(src.id);
    if (!produced?.length) {
      issues.push(`experience ${src.id} (${src.role} @ ${src.company}): missing from your output.`);
      return { id: src.id, bullets: srcBullets };
    }
    const cap = facts.bulletCaps[src.id] ?? 3;
    let bullets = produced;
    if (bullets.length > cap) {
      issues.push(`experience ${src.id}: ${bullets.length} bullets, maximum is ${cap} - keep only the strongest.`);
      bullets = bullets.slice(0, cap);
    }
    const firstWords = new Map<string, number>();
    bullets.forEach((b, i) => {
      const bad = inventedNumbers(b, allowed);
      if (bad.length) {
        issues.push(`experience ${src.id}, bullet ${i + 1}: numbers not in the source (${bad.join(', ')}) - remove them or use the real figure.`);
        if (!badBullets.has(src.id)) badBullets.set(src.id, new Set());
        badBullets.get(src.id)!.add(i);
      }
      const pad = checkPadding ? paddingStart(b, sourceStems) : -1;
      if (pad >= 0) {
        issues.push(`experience ${src.id}, bullet ${i + 1}: the clause "${b.slice(pad).replace(/^[,;\s—–]+/, '')}" states something the source never says - remove it or replace it with a fact from the source.`);
        if (!padded.has(src.id)) padded.set(src.id, new Map());
        padded.get(src.id)!.set(i, pad);
      }
      const wc = wordCount(b);
      if (wc > 30) issues.push(`experience ${src.id}, bullet ${i + 1}: ${wc} words - cut to 12-25.`);
      if (hasFirstPerson(b, lang)) issues.push(`experience ${src.id}, bullet ${i + 1}: first person - rewrite impersonally.`);
      const c = findCliches(b, lang);
      if (c.length) issues.push(`experience ${src.id}, bullet ${i + 1}: weak/duty phrasing (${c.join(', ')}) - lead with an action and result.`);
      const fw = b.split(/\s+/)[0]?.toLowerCase().replace(/[^\p{L}]/gu, '') ?? '';
      if (fw) firstWords.set(fw, (firstWords.get(fw) ?? 0) + 1);
    });
    for (const [w, n] of firstWords) {
      if (n > 1) issues.push(`experience ${src.id}: ${n} bullets start with "${w}" - vary the action verbs.`);
    }
    return { id: src.id, bullets };
  });

  let skillGroups = cleanSkillCategories(deepStripEmoji(out.skillGroups), cvLanguages);
  const totalSkills = skillGroups.reduce((n, c) => n + c.skills.length, 0);
  if (!skillGroups.length) {
    issues.push('skillGroups: missing or empty.');
    skillGroups = original.skillGroups;
  } else if (totalSkills < 8) {
    issues.push(`skillGroups: only ${totalSkills} skills - aim for 9-15 evidenced hard skills.`);
  }

  return { draft: { title, summary: summary || original.summary, experience, skillGroups }, issues, badBullets, padded, summaryBadNumbers };
}

// Last line of defence after the repair pass: padding is cut at the clause
// boundary, bullets with invented numbers are dropped, summary sentences with
// invented numbers are removed.
function enforceTruth(a: Assessment, exps: OptimizeInputExperience[], originalSummary: string): Draft {
  const experience = a.draft.experience.map((e) => {
    const bad = a.badBullets.get(e.id);
    const pads = a.padded.get(e.id);
    let bullets = e.bullets;
    if (bad?.size || pads?.size) {
      bullets = bullets
        .map((b, i) => {
          const cut = pads?.get(i);
          return cut === undefined ? b : b.slice(0, cut).replace(/[\s,;—–]+$/, '') + '.';
        })
        .filter((_, i) => !bad?.has(i));
      if (!bullets.length) bullets = splitBullets(exps.find((x) => x.id === e.id)?.desc ?? '');
    }
    return { id: e.id, bullets: metricsFirst(bullets) };
  });
  let summary = a.draft.summary;
  if (a.summaryBadNumbers.length) {
    const sentences = summary.split(/(?<=[.!?])\s+/);
    const kept = sentences.filter((s) => !a.summaryBadNumbers.some((n) => s.includes(n)));
    summary = kept.length >= 2 ? kept.join(' ') : originalSummary || kept.join(' ');
  }
  return { ...a.draft, summary, experience };
}

// Structural score against the gold standard, computed from what was produced.
function structuralAtsScore(d: Draft): number {
  let score = 40;
  const sw = wordCount(d.summary);
  score += sw >= 40 && sw <= 80 ? 15 : sw > 0 ? 7 : 0;
  const totalSkills = d.skillGroups.reduce((n, c) => n + c.skills.length, 0);
  score += totalSkills >= 9 && totalSkills <= 15 ? 15 : totalSkills > 0 ? 7 : 0;
  const exps = d.experience.filter((e) => e.bullets.length);
  if (exps.length) {
    score += Math.round((exps.filter((e) => e.bullets.length >= 2).length / exps.length) * 15);
    score += Math.round((exps.filter((e) => e.bullets.some((b) => /\d/.test(b))).length / exps.length) * 15);
  }
  return Math.max(0, Math.min(100, score));
}

function factsFor(exps: OptimizeInputExperience[]): OptimizeFacts {
  return {
    yearsOfExperience: totalYearsOfExperience(exps),
    yearsByRecentRoles: cumulativeYears(exps),
    currentRole:
      exps[0] && (!exps[0].to.trim() || /presente|present|attuale|current|aujourd|heute|actualidad|atualidade|oggi|derzeit|em curso/i.test(exps[0].to))
        ? exps[0].role
        : null,
    bulletCaps: Object.fromEntries(exps.map((e, i) => [e.id, bulletCapFor(i, e.desc)])),
  };
}

// ─── POST /api/ai/optimize ─────────────────────────────────────────────────

export const OptimizeRequest = z.object({ resume: ResumeInput, lang: CvLangSchema.optional() });
export type OptimizeRequest = z.infer<typeof OptimizeRequest>;
export type OptimizeResponse = { resume: ResumeData; atsScore: number };

export async function optimizeResume({ resume, lang: rawLang }: OptimizeRequest, signal?: AbortSignal): Promise<OptimizeResponse> {
  const lang = rawLang ?? resume.lang;
  const exps = toSourceExperiences(resume);
  const lean = leanResume(resume);
  if (!exps.length && !lean.summary) throw new HttpError(400, 'EMPTY_CV', 'Il CV è ancora vuoto.');

  const cvLanguages = resume.languages.map((l) => l.name.trim()).filter(Boolean);
  const originalGroups = resume.skillGroups.length
    ? resume.skillGroups.map((g) => ({ name: g.name, skills: g.skills }))
    : resume.skills.length
      ? [{ name: lang === 'IT' ? 'Competenze' : 'Skills', skills: resume.skills }]
      : [];
  const original = { title: lean.title, summary: lean.summary, skillGroups: cleanSkillCategories(originalGroups, []) };
  const facts = factsFor(exps);

  const source = {
    title: lean.title,
    summary: lean.summary,
    experiences: exps,
    education: lean.education.map(({ degree, institution, grade, from, to }) => ({ degree, institution, grade, from, to })),
    certifications: lean.certifications,
    otherSections: lean.otherSections,
    existingSkills: lean.skills,
    languages: cvLanguages,
  };
  const sourceJson = JSON.stringify(source, null, 1);
  const ctx: Ctx = { lang, exps, facts, allowed: buildAllowedNumbers(sourceJson, facts), sourceStems: buildSourceStems(sourceJson), original, cvLanguages };
  const system = P.optimizeSystem(lang);
  const opts = { maxOutputTokens: 8000, signal };

  const first = await aiObject(OptimizeOutput, system, P.optimizePrompt({ lang, facts, sourceJson }), { ...opts, temperature: 0.4 });
  let assessment = assess(first, ctx);

  // One targeted repair pass: the model gets its own draft plus the exact rule
  // violations found by code, and fixes only those.
  if (assessment.issues.length) {
    const repaired = await aiObject(
      OptimizeOutput,
      system,
      P.optimizeRepairPrompt({ lang, facts, sourceJson, draft: first, issues: assessment.issues }),
      { ...opts, temperature: 0.2 },
    ).catch(() => null);
    if (repaired) {
      const second = assess(repaired, ctx);
      if (second.issues.length <= assessment.issues.length) assessment = second;
    }
  }

  const final = enforceTruth(assessment, exps, original.summary);
  const bulletsById = new Map(final.experience.map((e) => [e.id, e.bullets]));
  const skillGroups = toSkillGroups(final.skillGroups, resume.skillGroups);

  const out: ResumeData = {
    ...resume,
    lang,
    personal: { ...resume.personal, title: final.title || resume.personal.title },
    summary: final.summary,
    // Reverse-chronological, the order the CV is rendered and was written in.
    experience: sortReverseChronological(resume.experience).map((e) => {
      const bullets = bulletsById.get(e.id);
      return bullets?.length ? { ...e, description: bulletsToDescription(bullets) } : e;
    }),
    education: sortReverseChronological(resume.education),
    skillGroups,
    skills: skillGroups.flatMap((g) => g.skills),
  };
  return { resume: out, atsScore: structuralAtsScore(final) };
}

// ─── POST /api/ai/rewrite-field ────────────────────────────────────────────

export const RewriteFieldRequest = z.object({
  field: z.enum(['summary', 'title', 'experience', 'experience-role', 'experience-skills', 'experience-tips']),
  resume: ResumeInput,
  experienceId: z.string().max(100).optional(),
  // Overrides the stored value (e.g. text being edited and not yet saved).
  value: z.string().max(4000).optional(),
  mode: z.enum(['improve', 'rephrase', 'apply-tip']).default('improve'),
  tip: z.string().max(400).optional(),
  instruction: z.string().max(200).optional(),
  lang: CvLangSchema.optional(),
});
export type RewriteFieldRequest = z.input<typeof RewriteFieldRequest>;
export type RewriteFieldResponse = { text: string } | { suggestions: string[] };

const cleanLine = (t: string) => stripEmoji(t).trim().replace(/^["'“]+|["'”]+$/g, '').replace(/\s*\n+\s*/g, ' ');

export async function rewriteField(input: z.infer<typeof RewriteFieldRequest>, signal?: AbortSignal): Promise<RewriteFieldResponse> {
  const { field, resume } = input;
  const lang = input.lang ?? resume.lang;

  if (field === 'summary') return { text: await rewriteSummary(resume, lang, input.value ?? resume.summary, input.instruction, signal) };

  if (field === 'title') {
    const roles = toSourceExperiences(resume).slice(0, 3).map((e) => `${e.role} @ ${e.company}`);
    const text = cleanLine(await aiText(P.headlineSystem(lang, input.instruction), P.headlinePrompt(input.value ?? resume.personal.title, roles), { temperature: 0.4, maxOutputTokens: 200, signal }));
    return { text: text.slice(0, 120) || resume.personal.title };
  }

  const exp = resume.experience.find((e) => e.id === input.experienceId);
  if (!exp) throw new HttpError(400, 'EXPERIENCE_NOT_FOUND', 'Esperienza non trovata nel CV.');
  const description = (input.value ?? exp.description).trim();

  if (field === 'experience-role') {
    const text = cleanLine(await aiText(P.roleTitleSystem(lang, !!exp.role.trim()), P.roleTitlePrompt(exp.role.trim(), exp.company, description), { temperature: 0.3, maxOutputTokens: 200, signal }));
    return { text: text.slice(0, 120) || exp.role };
  }

  if (field === 'experience-skills') {
    const existing = allSkills(resume);
    const { suggestions } = await aiObject(z.object({ suggestions: z.array(z.string()) }), P.skillsSystem(lang, existing), P.experiencePrompt(exp.role, exp.company, description), { temperature: 0.3, maxOutputTokens: 600, signal });
    const have = new Set(existing.map((s) => s.toLowerCase()));
    const clean = cleanSkillCategories([{ name: 'x', skills: suggestions.map(cleanLine) }], resume.languages.map((l) => l.name));
    return { suggestions: (clean[0]?.skills ?? []).filter((s) => !have.has(s.toLowerCase())).slice(0, 6) };
  }

  if (field === 'experience-tips') {
    if (!description) throw new HttpError(400, 'EMPTY_FIELD', 'La descrizione è vuota.');
    const { suggestions } = await aiObject(z.object({ suggestions: z.array(z.string()) }), P.tipsSystem(lang), P.experiencePrompt(exp.role, exp.company, description), { temperature: 0.5, maxOutputTokens: 800, signal });
    return { suggestions: suggestions.map(cleanLine).filter(Boolean).slice(0, 3) };
  }

  // field === 'experience'
  if (!description) throw new HttpError(400, 'EMPTY_FIELD', 'La descrizione è vuota.');
  const exps = toSourceExperiences(resume);
  const index = Math.max(0, exps.findIndex((e) => e.id === exp.id));
  const cap = Math.max(2, bulletCapFor(index, description));
  const { bullets } = await aiObject(
    z.object({ bullets: z.array(z.string()) }),
    P.experienceSystem(lang, input.mode, { tip: input.tip, instruction: input.instruction, cap }),
    P.experiencePrompt(exp.role, exp.company, description),
    { temperature: input.mode === 'rephrase' ? 0.7 : 0.4, maxOutputTokens: 1500, signal },
  );
  // Numbers must come from this CV; a bullet carrying an invented one is dropped.
  const allowed = buildAllowedNumbers(`${description}\n${JSON.stringify(leanResume(resume))}`, factsFor(exps));
  // A trailing clause the source never supports (", ensuring alignment") is cut at the comma.
  const sourceStems = buildSourceStems(`${exp.role} ${exp.company}\n${description}\n${JSON.stringify(leanResume(resume))}`);
  const cleaned = cleanBullets(bullets);
  const checkPadding = sourceOverlap(cleaned, sourceStems) >= 0.35;
  const kept = cleaned.slice(0, cap)
    .filter((b) => !inventedNumbers(b, allowed).length)
    .map((b) => {
      const cut = checkPadding ? paddingStart(b, sourceStems) : -1;
      return cut > 0 ? b.slice(0, cut).replace(/[\s,;—–]+$/, '') : b;
    })
    .filter((b) => wordCount(b) >= 4);
  // A measured result is never lost in a rewrite: a source bullet whose
  // figures appear in no kept bullet comes back as written.
  const figures = (t: string) => (t.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(',', '.'));
  const keptFigures = new Set(kept.flatMap(figures));
  const lost = splitBullets(description).filter((b) => {
    const f = figures(b).filter((n) => !/^(19|20)\d{2}$/.test(n));
    return f.length > 0 && !f.some((n) => keptFigures.has(n));
  });
  const final = [...kept, ...lost];
  return { text: final.length ? bulletsToDescription(metricsFirst(final)) : description };
}

async function rewriteSummary(resume: ResumeData, lang: CvLang, current: string, instruction: string | undefined, signal?: AbortSignal): Promise<string> {
  const exps = toSourceExperiences(resume, 1500);
  const lean = leanResume(resume);
  const source = {
    title: lean.title,
    currentSummary: clip2000(current),
    experiences: exps,
    education: lean.education.map(({ degree, institution, grade }) => ({ degree, institution, grade })),
    certifications: lean.certifications.map(({ name, issuer }) => ({ name, issuer })),
    skills: lean.skills.slice(0, 40),
  };
  const facts: OptimizeFacts = { yearsOfExperience: totalYearsOfExperience(exps), yearsByRecentRoles: cumulativeYears(exps), currentRole: null, bulletCaps: {} };
  const sourceJson = JSON.stringify(source, null, 1);
  const allowed = buildAllowedNumbers(sourceJson, facts);
  const sourceStems = buildSourceStems(sourceJson);
  // Thin material = nothing beyond a title and a few words. The summary must
  // then stay short instead of inventing a career to fill 70 words.
  const thin = wordCount([...exps.map((e) => e.desc), ...source.skills, ...source.certifications.map((c) => c.name)].join(' ')) < 25;

  const system = P.summarySystem(lang, thin, exps.length > 0, instruction);
  const base = P.summaryPrompt(facts.yearsByRecentRoles, sourceJson);
  const opts = { maxOutputTokens: 3000, signal };

  const problems = (t: string): string[] => {
    const p: string[] = [];
    const nums = inventedNumbers(t, allowed);
    if (nums.length) p.push(`numbers not in the CV (${nums.join(', ')}) - remove them.`);
    if (hasFirstPerson(t, lang)) p.push('first person - rewrite impersonally.');
    const c = findCliches(t, lang);
    if (c.length) p.push(`cliches (${c.join(', ')}) - remove them.`);
    for (const s of unsupportedSentences(t, sourceStems)) p.push(`"${s}" claims things the CV never mentions - remove or replace with a real fact.`);
    const wc = wordCount(t);
    if (!thin && wc > 85) p.push(`${wc} words - cut to 45-75.`);
    if (thin && wc > 45) p.push(`${wc} words - with this little material keep it under 35 words.`);
    return p;
  };

  let summary = cleanLine(await aiText(system, base, { ...opts, temperature: 0.4 }));
  let issues = problems(summary);
  if (issues.length) {
    const repaired = cleanLine(await aiText(system, P.summaryRepairPrompt(base, summary, issues), { ...opts, temperature: 0.2 }).catch(() => ''));
    if (repaired && problems(repaired).length <= issues.length) {
      summary = repaired;
      issues = problems(repaired);
    }
  }
  // Whatever is still unbacked after the repair is removed, not shipped.
  if (issues.length) {
    const bad = new Set(unsupportedSentences(summary, sourceStems));
    const nums = inventedNumbers(summary, allowed);
    summary = summary
      .split(/(?<=[.!?])\s+/)
      .filter((s, i) => i === 0 || (!bad.has(s) && !nums.some((n) => s.includes(n))))
      .join(' ');
  }
  return summary || current;
}

const clip2000 = (s: string) => s.trim().slice(0, 2000);
