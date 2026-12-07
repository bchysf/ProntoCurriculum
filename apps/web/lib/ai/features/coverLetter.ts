import 'server-only';
import { z } from 'zod';
import { aiObject } from '../model';
import { TONES, coverLetterPrompt, coverLetterSystem } from '../prompts/coverLetter';
import { buildAllowedNumbers, cumulativeYears, inventedNumbers, totalYearsOfExperience } from '../cvStandard';
import { CvLangSchema, ResumeInput, allSkills, clamp, deepStripEmoji, toSourceExperiences } from '../shared';

/* Cover letter generated from the resume and a job ad. */

const LetterOutput = z.object({
  fitScore: z.number(),
  fitNote: z.string(),
  recipient: z.string(),
  opening: z.string(),
  body: z.array(z.string()),
  closing: z.string(),
  signOff: z.string(),
});

export const CoverLetterRequest = z.object({
  resume: ResumeInput,
  jobTitle: z.string().trim().min(2, 'Indica il ruolo').max(150),
  companyName: z.string().trim().max(150).default(''),
  jobDescription: z.string().max(20_000).default(''),
  tone: z.enum(TONES).default('human'),
  lang: CvLangSchema.optional(),
});
export type CoverLetterRequest = z.input<typeof CoverLetterRequest>;
export type CoverLetterResponse = {
  recipient: string;
  opening: string;
  body: string[];
  closing: string;
  signOff: string;
  fitScore: number;
  fitNote: string;
};

export async function generateCoverLetter(input: z.infer<typeof CoverLetterRequest>, signal?: AbortSignal): Promise<CoverLetterResponse> {
  const { resume, tone } = input;
  const lang = input.lang ?? resume.lang;
  const exps = toSourceExperiences(resume, 1200);
  const name = `${resume.personal.firstName} ${resume.personal.lastName}`.trim();
  const jobDescription = input.jobDescription.trim().slice(0, 6000);

  const prompt = coverLetterPrompt({
    name,
    title: resume.personal.title,
    summary: resume.summary.slice(0, 1500),
    experiences: exps.slice(0, 3).map((e) => `- ${e.role} presso ${e.company}${e.from ? ` (${e.from} - ${e.to || 'oggi'})` : ''}:\n${e.desc}`).join('\n'),
    skills: allSkills(resume).slice(0, 12).join(', '),
    jobTitle: input.jobTitle,
    companyName: input.companyName,
    jobDescription,
  });

  const raw = deepStripEmoji(
    await aiObject(LetterOutput, coverLetterSystem(lang, tone, input.companyName), prompt, { temperature: 0.7, maxOutputTokens: 2000, signal }),
  );

  // Numbers must come from the profile or the job ad; sentences with any
  // other number are removed rather than shipped.
  const allowed = buildAllowedNumbers(prompt, {
    yearsOfExperience: totalYearsOfExperience(exps),
    yearsByRecentRoles: cumulativeYears(exps),
    currentRole: null,
    bulletCaps: {},
  });
  const truthful = (text: string) => {
    const bad = inventedNumbers(text, allowed);
    if (!bad.length) return text.trim();
    return text
      .split(/(?<=[.!?])\s+/)
      .filter((s) => !bad.some((n) => s.includes(n)))
      .join(' ')
      .trim();
  };

  const signOff = raw.signOff.trim().replace(/\\n/g, '\n').split('\n')[0]?.trim() || 'Cordiali saluti,';
  return {
    recipient: raw.recipient.trim(),
    opening: truthful(raw.opening),
    body: raw.body.map(truthful).filter(Boolean).slice(0, 3),
    closing: truthful(raw.closing),
    signOff: name ? `${signOff}\n${name}` : signOff,
    fitScore: clamp(raw.fitScore),
    fitNote: raw.fitNote.trim(),
  };
}
