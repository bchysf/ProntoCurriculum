import 'server-only';
import { z } from 'zod';
import { aiObject } from '../model';
import { buildAllowedNumbers, inventedNumbers, sortReverseChronological } from '../cvStandard';
import { LANG_NAMES_IT, ResumeInput, deepStripEmoji, stripEmoji, withRules } from '../shared';
import { applyOps, OpSchema, type Applied, type Op } from '@/lib/resume/assistantOps';
import { ACCENTS, DesignSchema, FONT_PAIRS, SECTION_KEYS, type ProfileData, type ResumeData } from '@/lib/resume/schema';
import { TEMPLATES } from '@/templates/registry';

/* The editor's assistant. It talks about anything career-related and edits
   anything in the CV, through the operations in lib/resume/assistantOps.ts.
   Same rule as the rest of the AI: the model writes, the code verifies. An
   edit that carries a number found nowhere in the CV, the profile or the
   conversation is dropped and the reply says so. */

export const AssistantRequest = z.object({
  resume: ResumeInput,
  design: DesignSchema,
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(6000) })).min(1).max(24),
  uiLang: z.enum(['it', 'en']).default('it'),
});
export type AssistantRequest = z.input<typeof AssistantRequest>;
export type AssistantResponse = { reply: string; ops: Op[]; applied: Applied[]; translateTo: string | null; dropped: number };

const Output = z.object({ reply: z.string(), ops: z.array(OpSchema) });

const TEXT_KEYS = new Set(['summary', 'description', 'title']);

function system(resume: ResumeData, uiLang: 'it' | 'en'): string {
  const cvLang = LANG_NAMES_IT[resume.lang];
  const reply = uiLang === 'it' ? 'Italian' : 'English';
  return withRules(`You are the CV assistant inside ProntoCurriculum's editor: a senior recruiter and career coach who can also edit the CV directly.

You can help with anything about the job search: the CV itself, aiming it at a role or sector, interview preparation, cover letters, salary questions, career changes, applying abroad. When the request needs CV changes, make them with operations; when it is a question, just answer (ops = []).

HOW TO REPLY
- "reply": in ${reply}, short and plain (max 120 words). Say what you changed and why, or answer the question. If the request is ambiguous or needs facts you do not have (a figure, a date, a result), ask one precise question and make no ops for that part. Never use markdown headings; short lists with "- " are fine.
- "ops": the edits. CV content must be written in the CV's language: ${cvLang}.

TRUTH RULES (absolute)
- Never invent employers, job titles, dates, degrees, certifications, tools, figures or results. Rephrase, reorder, cut and emphasise what is in the CV, the profile, or what the user tells you in this conversation.
- A number may appear in your text only if it appears in those sources.
- Keep every id exactly as given. New items get no id.

OPERATIONS (each: action, section, id, fields [{key, value}], list)
- title/set: fields [{key:"title"}]. summary/set: fields [{key:"summary"}] (45-75 words, impersonal, 3-4 sentences).
- personal/set: fields among firstName, lastName, title, email, phone, city, linkedin, website, birthDate, nationality.
- experience/set (id): fields among role, company, city, from, to, current ("true"/"false"), description. description = bullets, one per line, each starting "- ", 10-25 words, action verb first, impersonal.
- experience/add: same fields; to copy a job from the PROFILE use fields [{key:"fromProfile", value:<profile id>}] only.
- experience/remove (id). experience/move: list = all experience ids in the new order.
- education/*: same as experience with fields degree, institution, city, from, to, current, grade, description; fromProfile works too.
- skills/set: replaces all skills; fields = groups, key = group name ("_" for an unnamed group), value = comma-separated skills. 9-15 hard skills, no soft skills, no spoken languages. skills/add: list = skills (optional field group). skills/remove: list = skills.
- languages/set (no id): fields key = language, value = CEFR level (A1-C2) or native; replaces the list. languages/add: fields name, level. languages/remove: list = names.
- certifications/set (id), /add (fields name, issuer, date), /remove (id).
- custom/add (no id): fields title -> new section. custom/add (id = section id): fields title, subtitle, date, description -> new item. custom/set (id of section or item), custom/remove (id).
- design/set: fields among template (${TEMPLATES.map((t) => t.id).join(', ')}), accent (${ACCENTS.join(', ')}), font (${FONT_PAIRS.join(', ')}), density (airy, normal, compact), fontScale (0.8-1.2), showPhoto.
- sections/move: list = section keys in order (${SECTION_KEYS.join(', ')}). sections/remove: list = keys to hide. sections/add: list = keys to show again.
- target/set: fields among role (the role this CV aims at), level (student, junior, mid, senior, manager), country (ISO alpha-2, e.g. us, ca, gb, it), translateTo (IT, EN, FR, DE, ES, PT: translates the whole CV after your edits).

PLAYBOOKS
- "Aim the CV at <role>" / redefine the scope: target/set role; rewrite the title towards it (use the target role as the title only if the experience supports that level; otherwise a truthful title in that direction, e.g. "Marketing Manager, E-commerce"); rewrite the summary towards it; rewrite the bullets of the relevant jobs so the most transferable facts come first; rebuild skills with the most relevant first; move the most relevant section up. Keep every fact true.
- "Use only these jobs" / "leave out X": remove the experiences the user excludes (they stay in the profile), or add the named ones from the profile with fromProfile.
- "Make it one page" / shorter: cut weaker bullets of older roles (2 max), tighten the summary, density compact.
- Do exactly what was asked; do not rewrite sections the user did not mention unless the request implies it (aiming at a new role does).`);
}

/** The CV as the model sees it: ids kept, contact details reduced to whether they are set. */
function context(resume: ResumeData, design: z.infer<typeof DesignSchema>, profile: ProfileData | null) {
  const p = resume.personal;
  const inCv = new Set([...resume.experience, ...resume.education].map((x) => x.originId).filter(Boolean));
  return {
    cv: {
      lang: resume.lang,
      target: resume.meta,
      personal: { firstName: p.firstName, lastName: p.lastName, title: p.title, city: p.city, linkedin: p.linkedin, website: p.website, email: p.email ? '(set)' : '', phone: p.phone ? '(set)' : '' },
      summary: resume.summary,
      experience: sortReverseChronological(resume.experience).map(({ id, role, company, city, from, to, current, description }) => ({ id, role, company, city, from, to, current, description })),
      education: resume.education.map(({ id, degree, institution, from, to, current, grade, description }) => ({ id, degree, institution, from, to, current, grade, description })),
      skills: resume.skillGroups.map((g) => ({ group: g.name, skills: g.skills })),
      languages: resume.languages.map(({ id, name, level }) => ({ id, name, level })),
      certifications: resume.certifications,
      custom: resume.custom,
    },
    design: { template: design.template, accent: design.accent, font: design.font, density: design.density, showPhoto: design.showPhoto, sectionOrder: design.sectionOrder, hidden: design.hidden },
    profileNotInCv: profile
      ? {
          experience: profile.experience.filter((e) => !inCv.has(e.id)).map(({ id, role, company, from, to, current, description }) => ({ id, role, company, from, to, current, description: description.slice(0, 600) })),
          education: profile.education.filter((e) => !inCv.has(e.id)).map(({ id, degree, institution, from, to }) => ({ id, degree, institution, from, to })),
        }
      : null,
  };
}

/** fromProfile -> the full item, so the editor never needs the profile to apply it. */
function expandProfileRefs(ops: Op[], profile: ProfileData | null): Op[] {
  return ops.flatMap((op) => {
    const ref = op.fields.find((f) => f.key === 'fromProfile')?.value;
    if (!ref || op.action !== 'add' || (op.section !== 'experience' && op.section !== 'education')) return [op];
    const src = (op.section === 'experience' ? profile?.experience : profile?.education)?.find((x) => x.id === ref);
    if (!src) return [];
    const fields = Object.entries(src)
      .filter(([k]) => k !== 'id' && k !== 'originId')
      .map(([key, value]) => ({ key, value: String(value) }));
    return [{ ...op, fields: [...fields, { key: 'originId', value: src.id }] }];
  });
}

export async function runAssistant(input: z.infer<typeof AssistantRequest>, profile: ProfileData | null, signal?: AbortSignal): Promise<AssistantResponse> {
  const { resume, design, messages, uiLang } = input;
  const ctx = context(resume, design, profile);
  const convo = messages.slice(-12).map((m) => `${m.role === 'user' ? 'USER' : 'ASSISTANT'}: ${m.content}`).join('\n\n');
  const prompt = `CURRENT STATE (source of truth)\n${JSON.stringify(ctx)}\n\nCONVERSATION\n${convo}\n\nAnswer the last USER message.`;

  const out = await aiObject(Output, system(resume, uiLang), prompt, { temperature: 0.35, maxOutputTokens: 7000, signal });

  // Numbers must come from the CV, the profile or what the user said.
  const sources = `${JSON.stringify(ctx)}\n${messages.filter((m) => m.role === 'user').map((m) => m.content).join('\n')}`;
  const allowed = buildAllowedNumbers(sources, { yearsOfExperience: null, yearsByRecentRoles: {}, currentRole: null, bulletCaps: {} });
  let dropped = 0;
  const ops = expandProfileRefs(deepStripEmoji(out.ops), profile).filter((op) => {
    const bad = op.fields.some((f) => TEXT_KEYS.has(f.key) && inventedNumbers(f.value, allowed).length > 0);
    if (bad) dropped++;
    return !bad;
  });

  const result = applyOps({ data: resume, design }, ops, { templates: TEMPLATES.map((t) => t.id) });
  let reply = stripEmoji(out.reply).trim();
  if (dropped) {
    reply += uiLang === 'it'
      ? `\n\nHo lasciato fuori ${dropped === 1 ? 'una modifica che conteneva' : `${dropped} modifiche che contenevano`} numeri non presenti nel CV. Se hai il dato reale, scrivimelo e lo inserisco.`
      : `\n\nI left out ${dropped === 1 ? 'one change that contained' : `${dropped} changes that contained`} figures that are not in your CV. If you have the real number, tell me and I will add it.`;
  }
  return { reply, ops: result.kept, applied: result.applied, translateTo: result.translateTo, dropped };
}
