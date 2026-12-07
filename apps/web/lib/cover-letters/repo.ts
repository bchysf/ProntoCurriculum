import 'server-only';
import { z } from 'zod';
import { and, desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { HttpError } from '@/lib/api';

const C = schema.coverLetters;

export const CoverLetterBodySchema = z.object({
  recipient: z.string().max(2000).default(''),
  opening: z.string().max(4000).default(''),
  body: z.array(z.string().max(8000)).max(20).default([]),
  closing: z.string().max(4000).default(''),
  signOff: z.string().max(500).default(''),
});

const fields = {
  company: z.string().trim().max(200),
  role: z.string().trim().max(200),
  tone: z.string().trim().max(40),
  lang: z.string().trim().max(8),
  content: CoverLetterBodySchema,
  resumeId: z.uuid().nullable(),
};

export const CoverLetterCreateSchema = z.object({
  company: fields.company.default(''),
  role: fields.role.default(''),
  tone: fields.tone.default('professionale'),
  lang: fields.lang.default('IT'),
  content: fields.content,
  resumeId: fields.resumeId.optional(),
});
export const CoverLetterPatchSchema = z.object(fields).partial();

async function assertResume(userId: string, resumeId: string | null | undefined) {
  if (!resumeId) return;
  const r = await db.query.resumes.findFirst({ where: and(eq(schema.resumes.id, resumeId), eq(schema.resumes.userId, userId)), columns: { id: true } });
  if (!r) throw new HttpError(404, 'NOT_FOUND');
}

export async function listCoverLetters(userId: string) {
  return db.query.coverLetters.findMany({ where: eq(C.userId, userId), orderBy: [desc(C.updatedAt)], limit: 100 });
}

export async function getCoverLetter(userId: string, id: string) {
  const row = await db.query.coverLetters.findFirst({ where: and(eq(C.id, id), eq(C.userId, userId)) });
  if (!row) throw new HttpError(404, 'NOT_FOUND');
  return row;
}

export async function createCoverLetter(userId: string, input: z.infer<typeof CoverLetterCreateSchema>) {
  await assertResume(userId, input.resumeId);
  const [row] = await db.insert(C).values({ ...input, resumeId: input.resumeId ?? null, userId }).returning();
  return row;
}

export async function updateCoverLetter(userId: string, id: string, patch: z.infer<typeof CoverLetterPatchSchema>) {
  await assertResume(userId, patch.resumeId);
  const [row] = await db.update(C).set({ ...patch, updatedAt: new Date() })
    .where(and(eq(C.id, id), eq(C.userId, userId))).returning();
  if (!row) throw new HttpError(404, 'NOT_FOUND');
  return row;
}

export async function deleteCoverLetter(userId: string, id: string) {
  const rows = await db.delete(C).where(and(eq(C.id, id), eq(C.userId, userId))).returning({ id: C.id });
  if (!rows.length) throw new HttpError(404, 'NOT_FOUND');
  return { ok: true as const };
}
