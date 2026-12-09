import { bulletCapFor, findCliches, hasFirstPerson, sortReverseChronological, splitBullets, wordCount } from '@/lib/ai/cvStandard';
import { cleanGroups, flattenSkills } from './normalise';
import type { ResumeData } from './schema';

/* The criteria each CV section is judged by. One list, used three ways: the
   optimiser shows them before and after a rewrite, the server tells the model
   which ones fail, and the editor can show what is still missing. Pure, so
   it runs on both sides.

   `fix` says who can satisfy a criterion: 'ai' (a rewrite can), 'auto' (code
   can, no model needed) or 'you' (only the person knows: a missing date, a
   real figure). The optimiser never pretends to fix a 'you' criterion. */

export type SectionKind = 'title' | 'summary' | 'experience' | 'education' | 'skills' | 'languages' | 'certifications';
export type SectionTarget = { kind: SectionKind; id?: string };
export type CriterionId =
  | 'present' | 'short' | 'noCliche' | 'onTarget'
  | 'length' | 'sentences' | 'noFirstPerson' | 'proof'
  | 'dates' | 'bullets' | 'cap' | 'bulletLength' | 'actionVerbs' | 'variedVerbs' | 'metrics'
  | 'complete' | 'order' | 'concise'
  | 'count' | 'grouped' | 'noDuplicates' | 'noLanguages' | 'noSoft' | 'evidenced'
  | 'levels' | 'cefr' | 'dated';
export type Criterion = { id: CriterionId; ok: boolean; fix: 'ai' | 'auto' | 'you' };

const words = (s: string) => wordCount(s);
const sentences = (s: string) => s.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);
const tokens = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}+#]+/u).filter((t) => t.length > 2);

// Soft skills belong in the bullets, as evidence, not in the skills list.
const SOFT = [
  'teamwork', 'team work', 'team player', 'communication', 'communication skills', 'problem solving', 'problem-solving', 'leadership',
  'time management', 'adaptability', 'flexibility', 'creativity', 'attention to detail', 'work ethic', 'interpersonal skills', 'critical thinking',
  'lavoro di squadra', 'lavoro in team', 'comunicazione', 'capacità comunicative', 'problem solving', 'flessibilità', 'adattabilità', 'creatività',
  'precisione', 'puntualità', 'gestione del tempo', 'capacità organizzative', 'spirito di squadra', 'proattività', 'resilienza',
  "travail d'équipe", 'esprit d’équipe', 'teamfähigkeit', 'kommunikationsfähigkeit', 'trabajo en equipo', 'comunicación', 'trabalho em equipe',
];
export const isSoftSkill = (s: string) => SOFT.includes(s.trim().toLowerCase());

/* CEFR levels: free text ("fluent", "ottimo", "native") -> A1..C2 / native. */
const CEFR_RE = /\b(A1|A2|B1|B2|C1|C2)\b/i;
const NATIVE_RE = /madre\s?lingua|native|mother tongue|langue maternelle|muttersprache|nativo|nativa|lengua materna|língua materna/i;
const LEVEL_WORDS: Array<[RegExp, string]> = [
  [/bilingu|bilingual|zweisprachig/i, 'C2'],
  [/fluent|fluente|courant|fließend|fliessend|verhandlungssicher|fluido|avanzat|advanced|avancé|ottimo|excellent|eccellente|proficient/i, 'C1'],
  [/upper[- ]?intermediate|buono|good|bon|gut|bueno|bom/i, 'B2'],
  [/intermediate|intermedio|intermédiaire|mittel|discreto|conversational|conversazione/i, 'B1'],
  [/elementary|elementare|basic|base|basique|grundkenntnisse|básico|scolastico|school/i, 'A2'],
  [/beginner|principiante|débutant|anfänger/i, 'A1'],
];
export function cefrOf(level: string): string | null {
  const v = level.trim();
  if (!v) return null;
  if (NATIVE_RE.test(v)) return 'native';
  const m = CEFR_RE.exec(v);
  if (m) return m[1].toUpperCase();
  for (const [re, l] of LEVEL_WORDS) if (re.test(v)) return l;
  return null;
}

const bulletLines = (desc: string) => desc.split('\n').map((l) => l.trim()).filter((l) => /^[-•*]/.test(l));

/** The sections worth optimising in this CV, in reading order. */
export function sectionTargets(d: ResumeData): SectionTarget[] {
  const out: SectionTarget[] = [{ kind: 'title' }, { kind: 'summary' }];
  for (const e of sortReverseChronological(d.experience)) {
    if (e.role.trim() || e.description.trim()) out.push({ kind: 'experience', id: e.id });
  }
  if (d.education.length) out.push({ kind: 'education' });
  out.push({ kind: 'skills' });
  if (d.languages.length) out.push({ kind: 'languages' });
  if (d.certifications.length) out.push({ kind: 'certifications' });
  return out;
}

export const targetKey = (t: SectionTarget) => (t.id ? `${t.kind}:${t.id}` : t.kind);

/** The role the CV is written towards: the explicit target, else the latest job. */
export function targetRoleOf(d: ResumeData): string {
  return d.meta.targetRole.trim() || d.personal.title.trim() || sortReverseChronological(d.experience)[0]?.role.trim() || '';
}

export function criteriaFor(d: ResumeData, t: SectionTarget): Criterion[] {
  const lang = d.lang;
  switch (t.kind) {
    case 'title': {
      const v = d.personal.title.trim();
      const role = d.meta.targetRole.trim();
      return [
        { id: 'present', ok: v.length > 2, fix: 'ai' },
        { id: 'short', ok: v.length > 0 && words(v) <= 7, fix: 'ai' },
        { id: 'noCliche', ok: !findCliches(v, lang).length, fix: 'ai' },
        ...(role ? [{ id: 'onTarget' as const, ok: tokens(role).some((x) => tokens(v).includes(x)), fix: 'ai' as const }] : []),
      ];
    }
    case 'summary': {
      const v = d.summary.trim();
      const w = words(v);
      const s = sentences(v).length;
      const skills = flattenSkills(cleanGroups(d.skillGroups)).map((x) => x.toLowerCase());
      const role = d.meta.targetRole.trim();
      return [
        { id: 'present', ok: w > 0, fix: 'ai' },
        { id: 'length', ok: w >= 40 && w <= 85, fix: 'ai' },
        { id: 'sentences', ok: s >= 2 && s <= 4, fix: 'ai' },
        { id: 'noFirstPerson', ok: w > 0 && !hasFirstPerson(v, lang), fix: 'ai' },
        { id: 'noCliche', ok: w > 0 && !findCliches(v, lang).length, fix: 'ai' },
        { id: 'proof', ok: /\d/.test(v) || skills.some((k) => k.length > 2 && v.toLowerCase().includes(k)), fix: 'ai' },
        ...(role ? [{ id: 'onTarget' as const, ok: tokens(role).some((x) => tokens(v).includes(x)), fix: 'ai' as const }] : []),
      ];
    }
    case 'experience': {
      const sorted = sortReverseChronological(d.experience);
      const index = Math.max(0, sorted.findIndex((e) => e.id === t.id));
      const e = sorted[index];
      if (!e) return [];
      const lines = bulletLines(e.description);
      const all = splitBullets(e.description);
      const cap = bulletCapFor(index, e.description);
      const first = lines.map((b) => b.replace(/^[-•*]\s*/, '').split(/\s+/)[0]?.toLowerCase() ?? '');
      const text = all.join(' ');
      return [
        { id: 'dates', ok: Boolean(e.from.trim() && (e.current || e.to.trim())), fix: 'you' },
        { id: 'bullets', ok: lines.length >= Math.min(2, cap) && lines.length === all.length, fix: 'ai' },
        { id: 'cap', ok: all.length <= Math.max(cap, 2), fix: 'ai' },
        { id: 'bulletLength', ok: all.length > 0 && all.every((b) => words(b) >= 6 && words(b) <= 30), fix: 'ai' },
        { id: 'actionVerbs', ok: all.length > 0 && !hasFirstPerson(text, lang) && !findCliches(text, lang).length, fix: 'ai' },
        { id: 'variedVerbs', ok: new Set(first).size === first.length, fix: 'ai' },
        // A rewrite cannot invent a figure: only the person can add one.
        { id: 'metrics', ok: all.some((b) => /\d/.test(b)), fix: 'you' },
      ];
    }
    case 'education': {
      const sorted = sortReverseChronological(d.education);
      return [
        { id: 'complete', ok: d.education.every((e) => e.degree.trim() && e.institution.trim() && (e.current || e.to.trim())), fix: 'you' },
        { id: 'order', ok: sorted.every((e, i) => e.id === d.education[i]?.id), fix: 'auto' },
        { id: 'concise', ok: d.education.every((e) => words(e.description) <= 45), fix: 'ai' },
      ];
    }
    case 'skills': {
      const groups = cleanGroups(d.skillGroups);
      const list = flattenSkills(groups);
      const lower = list.map((s) => s.toLowerCase());
      const langs = d.languages.map((l) => l.name.trim().toLowerCase()).filter(Boolean);
      const hay = [d.summary, ...d.experience.map((e) => `${e.role} ${e.description}`), ...d.certifications.map((c) => c.name), ...d.education.map((e) => `${e.degree} ${e.description}`)].join(' ').toLowerCase();
      const evidenced = list.filter((s) => hay.includes(s.toLowerCase())).length;
      return [
        { id: 'count', ok: list.length >= 8 && list.length <= 16, fix: 'ai' },
        { id: 'grouped', ok: list.length < 8 || groups.filter((g) => g.name.trim()).length >= 2, fix: 'ai' },
        { id: 'noDuplicates', ok: new Set(lower).size === lower.length, fix: 'auto' },
        { id: 'noLanguages', ok: !lower.some((s) => langs.some((l) => s.includes(l))), fix: 'auto' },
        { id: 'noSoft', ok: list.filter(isSoftSkill).length <= 2, fix: 'ai' },
        { id: 'evidenced', ok: list.length > 0 && evidenced / list.length >= 0.5, fix: 'ai' },
      ];
    }
    case 'languages':
      return [
        { id: 'levels', ok: d.languages.every((l) => l.level.trim()), fix: 'you' },
        { id: 'cefr', ok: d.languages.every((l) => !l.level.trim() || cefrOf(l.level) !== null), fix: 'auto' },
      ];
    case 'certifications':
      return [
        { id: 'complete', ok: d.certifications.every((c) => c.name.trim() && c.issuer.trim()), fix: 'you' },
        { id: 'dated', ok: d.certifications.every((c) => c.date.trim()), fix: 'you' },
        { id: 'noDuplicates', ok: new Set(d.certifications.map((c) => c.name.trim().toLowerCase())).size === d.certifications.length, fix: 'auto' },
      ];
  }
}

/** 0-100 for one section: share of criteria met. */
export function sectionScore(c: Criterion[]): number {
  if (!c.length) return 100;
  return Math.round((c.filter((x) => x.ok).length / c.length) * 100);
}
