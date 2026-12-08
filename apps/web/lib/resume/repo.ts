import 'server-only';
import { z } from 'zod';
import { and, count, desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { HttpError } from '@/lib/api';
import { isUuid } from '@/lib/ids';
import { unlockedResumeIds } from '@/lib/billing/credits';
import { assembleFromProfile, seedProfileIfEmpty } from '@/lib/profile/repo';
import { DesignSchema, ResumeDataSchema, defaultDesign } from './schema';
import { normaliseResume, sizeProblem } from './normalise';
import { getTemplate } from '@/templates/registry';

/* Every query is scoped to the owner: there is no way to read another
   user's resume through these functions. Reads and writes both pass through
   normaliseResume, so stored documents are always in the current shape. */

export const RESUME_LIMIT = 30;
const LIST_MAX = 50;

type ResumeRow = typeof schema.resumes.$inferSelect;

function normalise(row: Pick<ResumeRow, 'data' | 'design'>) {
  const design = DesignSchema.parse(row.design ?? {});
  design.template = getTemplate(design.template).id;
  return { data: normaliseResume(row.data), design };
}

export async function getResume(userId: string, id: string) {
  if (!isUuid(id)) return null;
  const row = await db.query.resumes.findFirst({ where: and(eq(schema.resumes.id, id), eq(schema.resumes.userId, userId)) });
  if (!row) return null;
  return { ...row, ...normalise(row) };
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
  // An empty title is ignored rather than rejected: the editor restores the
  // default on blur, and autosave must not fail while the field is empty.
  title: z.string().trim().max(160).optional().transform((t) => t || undefined),
  data: ResumeDataSchema.optional(),
  design: DesignSchema.optional(),
  // updatedAt the client last saw. A newer row means another tab or device
  // saved in between: the write is refused instead of silently overwriting.
  baseUpdatedAt: z.iso.datetime({ offset: true }).optional(),
  force: z.boolean().optional(),
});
export type ResumePatch = z.infer<typeof ResumePatchSchema>;

const SIZE_MESSAGES = {
  PHOTO_TOO_LARGE: 'La foto è troppo pesante. Usa un’immagine più piccola.',
  TOO_LARGE: 'Il CV è troppo lungo per essere salvato.',
  TEXT_TOO_LONG: 'Un campo contiene troppo testo.',
} as const;

function assertSize(data: { personal: { photo: string } }) {
  const p = sizeProblem(data);
  if (p) throw new HttpError(413, p, SIZE_MESSAGES[p]);
}

async function countResumes(userId: string) {
  const [r] = await db.select({ n: count() }).from(schema.resumes).where(eq(schema.resumes.userId, userId));
  return r?.n ?? 0;
}

function defaultTitle(input: ResumeCreate) {
  if (input.title) return input.title;
  if (input.kind === 'tailored' && (input.jobTitle || input.jobCompany)) {
    return [input.jobTitle, input.jobCompany].filter(Boolean).join(' - ');
  }
  return 'CV';
}

const limitError = () => new HttpError(409, 'LIMIT', `Puoi salvare al massimo ${RESUME_LIMIT} CV. Eliminane uno per crearne un altro.`);

export async function createResume(user: { id: string; email: string }, input: ResumeCreate) {
  if ((await countResumes(user.id)) >= RESUME_LIMIT) throw limitError();
  if (input.parentId) {
    const parent = await db.query.resumes.findFirst({
      where: and(eq(schema.resumes.id, input.parentId), eq(schema.resumes.userId, user.id)),
      columns: { id: true },
    });
    if (!parent) throw new HttpError(404, 'NOT_FOUND');
  }
  const data = normaliseResume(input.data ?? (await assembleFromProfile(user)));
  assertSize(data);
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
  // The first CV someone writes or imports becomes their profile, so the
  // second CV can start from it. A profile with content is never touched.
  if ((input.kind ?? 'base') === 'base') await seedProfileIfEmpty(user.id, data);
  return { id: row.id };
}

/** Editor autosave: one owner-scoped UPDATE, refused if the row moved on. */
export async function updateResume(userId: string, id: string, patch: ResumePatch) {
  if (!isUuid(id)) throw new HttpError(404, 'NOT_FOUND');
  const set: Partial<typeof schema.resumes.$inferInsert> = { updatedAt: new Date() };
  if (patch.title !== undefined) set.title = patch.title;
  if (patch.data !== undefined) {
    set.data = normaliseResume(patch.data);
    assertSize(set.data);
  }
  if (patch.design !== undefined) set.design = patch.design;

  if (patch.baseUpdatedAt && !patch.force) {
    const cur = await db.query.resumes.findFirst({
      where: and(eq(schema.resumes.id, id), eq(schema.resumes.userId, userId)),
      columns: { updatedAt: true },
    });
    if (!cur) throw new HttpError(404, 'NOT_FOUND');
    // 1 s tolerance: timestamps round-trip through JSON at ms precision.
    if (cur.updatedAt.getTime() - new Date(patch.baseUpdatedAt).getTime() > 1000) {
      throw new HttpError(409, 'CONFLICT', 'Questo CV è stato modificato in un’altra scheda.');
    }
  }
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

export async function duplicateResume(userId: string, id: string, copySuffix = '(copia)') {
  const src = await db.query.resumes.findFirst({ where: and(eq(schema.resumes.id, id), eq(schema.resumes.userId, userId)) });
  if (!src) throw new HttpError(404, 'NOT_FOUND');
  if ((await countResumes(userId)) >= RESUME_LIMIT) throw limitError();
  const [row] = await db.insert(schema.resumes).values({
    userId,
    title: `${src.title} ${copySuffix}`.slice(0, 160),
    data: normaliseResume(src.data),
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
