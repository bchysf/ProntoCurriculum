import 'server-only';
import { z } from 'zod';
import { and, desc, asc, eq, inArray, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { APPLICATION_STATUSES } from '@/db/schema';
import { HttpError } from '@/lib/api';

const A = schema.applications;

const fields = {
  company: z.string().trim().min(1).max(200),
  role: z.string().trim().min(1).max(200),
  url: z.string().trim().max(2000),
  location: z.string().trim().max(200),
  status: z.enum(APPLICATION_STATUSES),
  resumeId: z.uuid().nullable(),
  coverLetterId: z.uuid().nullable(),
  notes: z.string().max(20000),
  position: z.number().int().min(0).max(100000),
};

export const ApplicationCreateSchema = z.object({
  company: fields.company,
  role: fields.role,
  url: fields.url.optional(),
  location: fields.location.optional(),
  status: fields.status.optional(),
  resumeId: fields.resumeId.optional(),
  coverLetterId: fields.coverLetterId.optional(),
  notes: fields.notes.optional(),
});
export const ApplicationPatchSchema = z.object(fields).partial();
export const ReorderSchema = z.object({ status: fields.status, ids: z.array(z.uuid()).max(500) });

type Create = z.infer<typeof ApplicationCreateSchema>;
type Patch = z.infer<typeof ApplicationPatchSchema>;

/** Linked rows must belong to the same user; otherwise 404, as if absent. */
async function assertLinks(userId: string, v: { resumeId?: string | null; coverLetterId?: string | null }) {
  if (v.resumeId) {
    const r = await db.query.resumes.findFirst({ where: and(eq(schema.resumes.id, v.resumeId), eq(schema.resumes.userId, userId)), columns: { id: true } });
    if (!r) throw new HttpError(404, 'NOT_FOUND');
  }
  if (v.coverLetterId) {
    const c = await db.query.coverLetters.findFirst({ where: and(eq(schema.coverLetters.id, v.coverLetterId), eq(schema.coverLetters.userId, userId)), columns: { id: true } });
    if (!c) throw new HttpError(404, 'NOT_FOUND');
  }
}

const selectWithResume = {
  id: A.id, userId: A.userId, resumeId: A.resumeId, coverLetterId: A.coverLetterId,
  company: A.company, role: A.role, url: A.url, location: A.location, status: A.status,
  position: A.position, notes: A.notes, appliedAt: A.appliedAt, createdAt: A.createdAt, updatedAt: A.updatedAt,
  resumeTitle: schema.resumes.title,
};

export async function listApplications(userId: string) {
  return db.select(selectWithResume).from(A)
    .leftJoin(schema.resumes, and(eq(schema.resumes.id, A.resumeId), eq(schema.resumes.userId, userId)))
    .where(eq(A.userId, userId))
    .orderBy(asc(A.status), asc(A.position), desc(A.updatedAt));
}

async function getOne(userId: string, id: string) {
  const [row] = await db.select(selectWithResume).from(A)
    .leftJoin(schema.resumes, and(eq(schema.resumes.id, A.resumeId), eq(schema.resumes.userId, userId)))
    .where(and(eq(A.id, id), eq(A.userId, userId)));
  if (!row) throw new HttpError(404, 'NOT_FOUND');
  return row;
}

// Keeps the first date the application moved to "applied".
const appliedAtFor = (status: string | undefined) =>
  status === 'applied' ? sql`coalesce(${A.appliedAt}, now())` : undefined;

export async function createApplication(userId: string, input: Create) {
  await assertLinks(userId, input);
  const status = input.status ?? 'wishlist';
  const [{ next }] = await db.select({ next: sql<number>`coalesce(max(${A.position}) + 1, 0)::int` })
    .from(A).where(and(eq(A.userId, userId), eq(A.status, status)));
  const [row] = await db.insert(A).values({
    userId,
    company: input.company,
    role: input.role,
    url: input.url ?? '',
    location: input.location ?? '',
    status,
    resumeId: input.resumeId ?? null,
    coverLetterId: input.coverLetterId ?? null,
    notes: input.notes ?? '',
    position: next,
    appliedAt: status === 'applied' ? new Date() : null,
  }).returning({ id: A.id });
  return getOne(userId, row.id);
}

export async function updateApplication(userId: string, id: string, patch: Patch) {
  await assertLinks(userId, patch);
  const appliedAt = appliedAtFor(patch.status);
  const [row] = await db.update(A)
    .set({ ...patch, ...(appliedAt ? { appliedAt } : {}), updatedAt: new Date() })
    .where(and(eq(A.id, id), eq(A.userId, userId)))
    .returning({ id: A.id });
  if (!row) throw new HttpError(404, 'NOT_FOUND');
  return getOne(userId, id);
}

export async function deleteApplication(userId: string, id: string) {
  const rows = await db.delete(A).where(and(eq(A.id, id), eq(A.userId, userId))).returning({ id: A.id });
  if (!rows.length) throw new HttpError(404, 'NOT_FOUND');
  return { ok: true as const };
}

/** Moves `ids` into `status` with position = index, in one statement (so
 *  one transaction). Ids the user does not own are silently ignored. */
export async function reorderApplications(userId: string, status: Patch['status'] & string, ids: string[]) {
  if (!ids.length) return { ok: true as const, updated: 0 };
  const arr = sql`array[${sql.join(ids.map((i) => sql`${i}`), sql`, `)}]::uuid[]`;
  const rows = await db.update(A).set({
    status,
    position: sql`array_position(${arr}, ${A.id}) - 1`,
    ...(status === 'applied' ? { appliedAt: sql`coalesce(${A.appliedAt}, now())` } : {}),
    updatedAt: new Date(),
  }).where(and(eq(A.userId, userId), inArray(A.id, ids))).returning({ id: A.id });
  return { ok: true as const, updated: rows.length };
}
