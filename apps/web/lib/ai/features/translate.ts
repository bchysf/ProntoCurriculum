import 'server-only';
import { z } from 'zod';
import { aiObject } from '../model';
import { translatePrompt, translateSystem } from '../prompts/translate';
import { CvLangSchema, ResumeInput, deepStripEmoji } from '../shared';
import type { ResumeData } from '@/lib/resume/schema';

/* Whole-CV translation. Only translatable text goes to the model; ids, photo,
   contacts and every untranslatable field are kept from the original, and the
   translation is merged back by id (or by index for plain string lists). */

const Lines = z.array(z.string());
const TranslatePayload = z.object({
  title: z.string(),
  summary: z.string(),
  nationality: z.string(),
  experience: z.array(z.object({ id: z.string(), role: z.string(), from: z.string(), to: z.string(), lines: Lines })),
  education: z.array(z.object({ id: z.string(), degree: z.string(), from: z.string(), to: z.string(), grade: z.string(), lines: Lines })),
  skills: z.array(z.string()),
  skillGroups: z.array(z.object({ id: z.string(), name: z.string(), skills: z.array(z.string()) })),
  languages: z.array(z.object({ id: z.string(), name: z.string(), level: z.string() })),
  certifications: z.array(z.object({ id: z.string(), name: z.string() })),
  custom: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      items: z.array(z.object({ id: z.string(), title: z.string(), subtitle: z.string(), date: z.string(), lines: Lines })),
    }),
  ),
});
type Payload = z.infer<typeof TranslatePayload>;

export const TranslateRequest = z.object({ resume: ResumeInput, targetLang: CvLangSchema });
export type TranslateRequest = z.input<typeof TranslateRequest>;
export type TranslateResponse = { resume: ResumeData };

type Line = { bullet: boolean; text: string };
const LEAD = /^\s*(?:[-*•–—·▪◦]|\d+[.)])\s+/;

function toLines(text: string): Line[] {
  return text
    .replace(/\r/g, '')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => ({ bullet: LEAD.test(l), text: l.replace(LEAD, '').trim() }));
}

function fromLines(original: Line[], translated: string[] | undefined, fallback: string): string {
  const t = (translated ?? []).map((l) => l.replace(LEAD, '').trim()).filter(Boolean);
  if (!t.length) return fallback;
  if (t.length === original.length) return t.map((l, i) => (original[i].bullet ? `- ${l}` : l)).join('\n');
  const allBullets = original.length > 0 && original.every((l) => l.bullet);
  return t.map((l) => (allBullets ? `- ${l}` : l)).join('\n');
}

const pick = (translated: string | undefined, original: string) => (original.trim() && translated?.trim() ? translated.trim() : original);

function payloadOf(r: ResumeData): Payload {
  const lines = (s: string) => toLines(s).map((l) => l.text);
  return {
    title: r.personal.title,
    summary: r.summary,
    nationality: r.personal.nationality,
    experience: r.experience.map((e) => ({ id: e.id, role: e.role, from: e.from, to: e.to, lines: lines(e.description) })),
    education: r.education.map((e) => ({ id: e.id, degree: e.degree, from: e.from, to: e.to, grade: e.grade, lines: lines(e.description) })),
    skills: r.skills,
    skillGroups: r.skillGroups.map((g) => ({ id: g.id, name: g.name, skills: g.skills })),
    languages: r.languages.map((l) => ({ id: l.id, name: l.name, level: l.level })),
    certifications: r.certifications.map((c) => ({ id: c.id, name: c.name })),
    custom: r.custom.map((c) => ({
      id: c.id,
      title: c.title,
      items: c.items.map((i) => ({ id: i.id, title: i.title, subtitle: i.subtitle, date: i.date, lines: lines(i.description) })),
    })),
  };
}

/** Same length -> index-wise; otherwise the original list is kept. */
const sameLength = (t: string[] | undefined, o: string[]) => (t && t.length === o.length ? t.map((x, i) => pick(x, o[i])) : o);

export async function translateResume({ resume, targetLang }: z.infer<typeof TranslateRequest>, signal?: AbortSignal): Promise<TranslateResponse> {
  if (targetLang === resume.lang) return { resume };
  const t = deepStripEmoji(
    await aiObject(TranslatePayload, translateSystem(targetLang), translatePrompt(JSON.stringify(payloadOf(resume))), {
      temperature: 0.2,
      maxOutputTokens: 10_000,
      signal,
    }),
  );
  const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]));
  const exp = byId(t.experience);
  const edu = byId(t.education);
  const groups = byId(t.skillGroups);
  const langs = byId(t.languages);
  const certs = byId(t.certifications);
  const custom = byId(t.custom);

  const out: ResumeData = {
    ...resume,
    lang: targetLang,
    personal: { ...resume.personal, title: pick(t.title, resume.personal.title), nationality: pick(t.nationality, resume.personal.nationality) },
    summary: pick(t.summary, resume.summary),
    experience: resume.experience.map((e) => {
      const x = exp.get(e.id);
      if (!x) return e;
      return { ...e, role: pick(x.role, e.role), from: pick(x.from, e.from), to: pick(x.to, e.to), description: fromLines(toLines(e.description), x.lines, e.description) };
    }),
    education: resume.education.map((e) => {
      const x = edu.get(e.id);
      if (!x) return e;
      return {
        ...e,
        degree: pick(x.degree, e.degree),
        from: pick(x.from, e.from),
        to: pick(x.to, e.to),
        grade: pick(x.grade, e.grade),
        description: fromLines(toLines(e.description), x.lines, e.description),
      };
    }),
    skills: sameLength(t.skills, resume.skills),
    skillGroups: resume.skillGroups.map((g) => {
      const x = groups.get(g.id);
      return x ? { ...g, name: pick(x.name, g.name), skills: sameLength(x.skills, g.skills) } : g;
    }),
    languages: resume.languages.map((l) => {
      const x = langs.get(l.id);
      return x ? { ...l, name: pick(x.name, l.name), level: pick(x.level, l.level) } : l;
    }),
    certifications: resume.certifications.map((c) => {
      const x = certs.get(c.id);
      return x ? { ...c, name: pick(x.name, c.name) } : c;
    }),
    custom: resume.custom.map((c) => {
      const x = custom.get(c.id);
      if (!x) return c;
      const items = byId(x.items);
      return {
        ...c,
        title: pick(x.title, c.title),
        items: c.items.map((i) => {
          const y = items.get(i.id);
          if (!y) return i;
          return {
            ...i,
            title: pick(y.title, i.title),
            subtitle: pick(y.subtitle, i.subtitle),
            date: pick(y.date, i.date),
            description: fromLines(toLines(i.description), y.lines, i.description),
          };
        }),
      };
    }),
  };
  return { resume: out };
}
