import 'server-only';
import { z } from 'zod';
import { and, count, desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { HttpError } from '@/lib/api';
import { isUuid } from '@/lib/ids';
import { unlockedResumeIds } from '@/lib/billing/credits';
import { DesignSchema, ResumeDataSchema, defaultDesign, emptyResume, type ResumeData } from './schema';
import { getTemplate } from '@/templates/registry';

/** Every query is scoped to the owner: there is no way to read another
 *  user's resume through these functions. */
export async function getResume(userId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const row = await db.query.resumes.findFirst({ where: and(eq(schema.resumes.id, id), eq(schema.resumes.userId, userId)) });
  if (!row) return null;
  // Normalise old/partial documents and legacy template ids on read.
  const design = DesignSchema.parse(row.design ?? {});
  design.template = getTemplate(design.template).id;
  return { ...row, data: ResumeDataSchema.parse(row.data ?? { personal: {} }), design };
}

export async function listResumes(userId: string) {
  return db.query.resumes.findMany({
    where: eq(schema.resumes.userId, userId),
    orderBy: [desc(schema.resumes.updatedAt)],
  });
}

/* ── Write side + API shapes ───────────────────────────────────────────── */

export const RESUME_LIMIT = 30;
const LIST_MAX = 50;

type ResumeRow = typeof schema.resumes.$inferSelect;

function normalise(row: ResumeRow) {
  const design = DesignSchema.parse(row.design ?? {});
  design.template = getTemplate(design.template).id;
  return { data: ResumeDataSchema.parse(row.data ?? { personal: {} }), design };
}

/** Item shape shared by GET /api/resumes and GET /api/resumes/[id]. */
export function toItem(row: ResumeRow, unlocked: boolean) {
  const { data, design } = normalise(row);
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    template: design.template,
    accent: design.accent,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    jobTitle: row.jobTitle,
    jobCompany: row.jobCompany,
    matchScore: row.matchScore,
    parentId: row.parentId,
    unlocked,
    data,
    design,
  };
}

export async function listResumeItems(userId: string) {
  const [rows, unlocked] = await Promise.all([
    db.query.resumes.findMany({
      where: eq(schema.resumes.userId, userId),
      orderBy: [desc(schema.resumes.updatedAt)],
      limit: LIST_MAX,
      columns: { jobDescription: false },
    }),
    unlockedResumeIds(userId).then((ids) => new Set(ids)),
  ]);
  return rows.map((r) => toItem({ ...r, jobDescription: null }, unlocked.has(r.id)));
}

export async function getResumeItem(userId: string, id: string) {
  if (!isUuid(id)) return null;
  const row = await db.query.resumes.findFirst({ where: and(eq(schema.resumes.id, id), eq(schema.resumes.userId, userId)) });
  if (!row) return null;
  const spent = await db.query.creditsLedger.findFirst({
    where: and(eq(schema.creditsLedger.userId, userId), eq(schema.creditsLedger.reason, 'spend'), eq(schema.creditsLedger.ref, id)),
    columns: { id: true },
  });
  return { ...toItem(row, Boolean(spent)), jobDescription: row.jobDescription };
}

export const ResumeCreateSchema = z.object({
  title: z.string().trim().max(160).optional(),
  data: ResumeDataSchema.optional(),
  design: DesignSchema.optional(),
  kind: z.enum(['base', 'tailored']).optional(),
  jobTitle: z.string().trim().max(200).nullish(),
  jobCompany: z.string().trim().max(200).nullish(),
  jobDescription: z.string().max(30000).nullish(),
  matchScore: z.number().int().min(0).max(100).nullish(),
  parentId: z.uuid().nullish(),
});
export type ResumeCreate = z.infer<typeof ResumeCreateSchema>;

export const ResumePatchSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  data: ResumeDataSchema.optional(),
  design: DesignSchema.optional(),
});
export type ResumePatch = z.infer<typeof ResumePatchSchema>;

async function countResumes(userId: string) {
  const [r] = await db.select({ n: count() }).from(schema.resumes).where(eq(schema.resumes.userId, userId));
  return r?.n ?? 0;
}

/** New resume seeded from the profile: personal details, education,
 *  languages and skills. Experiences are not copied (the archive is a
 *  separate, opt-in source in the editor). */
async function dataFromProfile(userId: string, email: string): Promise<ResumeData> {
  const p = await db.query.profiles.findFirst({ where: eq(schema.profiles.id, userId) });
  const base = emptyResume();
  if (!p) return { ...base, personal: { ...base.personal, email } };
  return ResumeDataSchema.parse({
    ...base,
    personal: {
      ...base.personal,
      firstName: p.firstName,
      lastName: p.lastName,
      title: p.headline,
      email: p.email || email,
      phone: p.phone,
      city: p.city,
      linkedin: p.linkedin,
      website: p.website,
    },
    summary: p.summary,
    education: p.education ?? [],
    languages: p.languages ?? [],
    skills: p.skills ?? [],
  });
}

function defaultTitle(input: ResumeCreate) {
  if (input.title) return input.title;
  if (input.kind === 'tailored' && (input.jobTitle || input.jobCompany)) {
    return [input.jobTitle, input.jobCompany].filter(Boolean).join(' - ');
  }
  return 'Il mio CV';
}

export async function createResume(user: { id: string; email: string }, input: ResumeCreate) {
  if ((await countResumes(user.id)) >= RESUME_LIMIT) {
    throw new HttpError(409, 'LIMIT', `Puoi salvare al massimo ${RESUME_LIMIT} CV. Eliminane uno per crearne un altro.`);
  }
  if (input.parentId) {
    const parent = await db.query.resumes.findFirst({
      where: and(eq(schema.resumes.id, input.parentId), eq(schema.resumes.userId, user.id)),
      columns: { id: true },
    });
    if (!parent) throw new HttpError(404, 'NOT_FOUND');
  }
  const data = input.data ?? (await dataFromProfile(user.id, user.email));
  const design = input.design ?? defaultDesign();
  const [row] = await db.insert(schema.resumes).values({
    userId: user.id,
    title: defaultTitle(input),
    data,
    design,
    kind: input.kind ?? 'base',
    jobTitle: input.jobTitle ?? null,
    jobCompany: input.jobCompany ?? null,
    jobDescription: input.jobDescription ?? null,
    matchScore: input.matchScore ?? null,
    parentId: input.parentId ?? null,
  }).returning({ id: schema.resumes.id });
  return { id: row.id };
}

/** Editor autosave: one owner-scoped UPDATE, nothing else. */
export async function updateResume(userId: string, id: string, patch: ResumePatch) {
  const set: Partial<typeof schema.resumes.$inferInsert> = { updatedAt: new Date() };
  if (patch.title !== undefined) set.title = patch.title;
  if (patch.data !== undefined) set.data = patch.data;
  if (patch.design !== undefined) set.design = patch.design;
  const [row] = await db.update(schema.resumes).set(set)
    .where(and(eq(schema.resumes.id, id), eq(schema.resumes.userId, userId)))
    .returning({ updatedAt: schema.resumes.updatedAt });
  if (!row) throw new HttpError(404, 'NOT_FOUND');
  return { updatedAt: row.updatedAt };
}

export async function deleteResume(userId: string, id: string) {
  const rows = await db.delete(schema.resumes)
    .where(and(eq(schema.resumes.id, id), eq(schema.resumes.userId, userId)))
    .returning({ id: schema.resumes.id });
  if (!rows.length) throw new HttpError(404, 'NOT_FOUND');
  return { ok: true as const };
}

export async function duplicateResume(userId: string, id: string) {
  const src = await db.query.resumes.findFirst({ where: and(eq(schema.resumes.id, id), eq(schema.resumes.userId, userId)) });
  if (!src) throw new HttpError(404, 'NOT_FOUND');
  if ((await countResumes(userId)) >= RESUME_LIMIT) {
    throw new HttpError(409, 'LIMIT', `Puoi salvare al massimo ${RESUME_LIMIT} CV. Eliminane uno per crearne un altro.`);
  }
  const [row] = await db.insert(schema.resumes).values({
    userId,
    title: `${src.title} (copia)`.slice(0, 160),
    data: src.data,
    design: src.design,
    kind: src.kind,
    jobTitle: src.jobTitle,
    jobCompany: src.jobCompany,
    jobDescription: src.jobDescription,
    matchScore: src.matchScore,
    parentId: src.parentId,
  }).returning({ id: schema.resumes.id });
  return { id: row.id };
}
