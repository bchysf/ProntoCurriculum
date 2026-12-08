import 'server-only';
import { z } from 'zod';
import { aiObject } from '../model';
import { parseCvSystem, parseLinkedinSystem, parsePrompt } from '../prompts/parse';
import { CvLangSchema, bulletsToDescription, cleanBullets, deepStripEmoji } from '../shared';
import { sortReverseChronological } from '../cvStandard';
import { CV_LANGS, emptyResume, newId, type ResumeData } from '@/lib/resume/schema';

/* Text -> ResumeData. The browser extracts the text (PDF/DOCX/paste); this
   only maps it onto fields. Ids are always generated here, never by the model,
   so later id-based merges can't collide. */

const ParseOutput = z.object({
  lang: z.enum(CV_LANGS),
  firstName: z.string(),
  lastName: z.string(),
  title: z.string(),
  email: z.string(),
  phone: z.string(),
  city: z.string(),
  linkedin: z.string(),
  website: z.string(),
  summary: z.string(),
  experience: z.array(
    z.object({ role: z.string(), company: z.string(), city: z.string(), from: z.string(), to: z.string(), bullets: z.array(z.string()) }),
  ),
  education: z.array(
    z.object({ degree: z.string(), institution: z.string(), city: z.string(), from: z.string(), to: z.string(), grade: z.string(), description: z.string() }),
  ),
  skills: z.array(z.string()),
  languages: z.array(z.object({ name: z.string(), level: z.string() })),
  certifications: z.array(z.object({ name: z.string(), issuer: z.string(), date: z.string() })),
  otherSections: z.array(
    z.object({ title: z.string(), items: z.array(z.object({ title: z.string(), subtitle: z.string(), date: z.string(), description: z.string() })) }),
  ),
});

export const ParseRequest = z.object({
  text: z.string().trim().min(20, 'Testo CV mancante o troppo corto').max(60_000),
  source: z.enum(['cv', 'linkedin']).default('cv'),
  lang: CvLangSchema.optional(),
});
export type ParseRequest = z.input<typeof ParseRequest>;
export type ParseResponse = { resume: ResumeData };

const PRESENT = /^(presente|present|attuale|current|oggi|in corso|aujourd'hui|heute|actualidad|atualidade|actual)$/i;

export async function parseResume(input: z.infer<typeof ParseRequest>, signal?: AbortSignal): Promise<ParseResponse> {
  const max = input.source === 'linkedin' ? 12_000 : 10_000;
  const system = input.source === 'linkedin' ? parseLinkedinSystem() : parseCvSystem();
  const raw = deepStripEmoji(
    await aiObject(ParseOutput, system, parsePrompt(input.text.slice(0, max)), { temperature: 0.1, maxOutputTokens: 6000, signal }),
  );

  const t = (s: string, n = 300) => s.trim().slice(0, n);
  const base = emptyResume(input.lang ?? raw.lang);
  const resume: ResumeData = {
    ...base,
    personal: {
      ...base.personal,
      firstName: t(raw.firstName, 80),
      lastName: t(raw.lastName, 80),
      title: t(raw.title, 120),
      email: t(raw.email, 200),
      phone: t(raw.phone, 60),
      city: t(raw.city, 100),
      linkedin: t(raw.linkedin, 200).replace(/^https?:\/\/(www\.)?/i, ''),
      website: t(raw.website, 200),
    },
    summary: t(raw.summary, 3000),
    experience: sortReverseChronological(
      raw.experience
        .filter((e) => e.role.trim() || e.company.trim())
        .map((e) => ({
          id: newId(),
          role: t(e.role, 150),
          company: t(e.company, 150),
          city: t(e.city, 100),
          from: t(e.from, 40),
          to: PRESENT.test(e.to.trim()) ? '' : t(e.to, 40),
          current: PRESENT.test(e.to.trim()),
          originId: '',
          description: bulletsToDescription(cleanBullets(e.bullets)).slice(0, 4000),
        })),
    ),
    education: sortReverseChronological(
      raw.education
        .filter((e) => e.degree.trim() || e.institution.trim())
        .map((e) => ({
          id: newId(),
          degree: t(e.degree, 200),
          institution: t(e.institution, 200),
          city: t(e.city, 100),
          from: t(e.from, 40),
          to: PRESENT.test(e.to.trim()) ? '' : t(e.to, 40),
          current: PRESENT.test(e.to.trim()),
          originId: '',
          grade: t(e.grade, 50),
          description: t(e.description, 1500),
        })),
    ),
    skills: [...new Set(raw.skills.map((s) => t(s, 60)).filter(Boolean))].slice(0, 25),
    languages: raw.languages.filter((l) => l.name.trim()).map((l) => ({ id: newId(), name: t(l.name, 60), level: t(l.level, 60) })),
    certifications: raw.certifications
      .filter((c) => c.name.trim())
      .map((c) => ({ id: newId(), name: t(c.name, 200), issuer: t(c.issuer, 150), date: t(c.date, 40) })),
    custom: raw.otherSections
      .filter((s) => s.title.trim() && s.items.length)
      .map((s) => ({
        id: newId(),
        title: t(s.title, 100),
        items: s.items.map((i) => ({ id: newId(), title: t(i.title, 150), subtitle: t(i.subtitle, 150), date: t(i.date, 40), description: t(i.description, 1500) })),
      })),
  };
  return { resume };
}
