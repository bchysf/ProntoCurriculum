import 'server-only';
import { z } from 'zod';
import { and, desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { HttpError } from '@/lib/api';

/* Master archive of experiences. Never written as a side effect of saving a
   resume (the old app did, and filled the archive with duplicates). */
const E = schema.experiences;

const fields = {
  role: z.string().trim().min(1).max(200),
  company: z.string().trim().min(1).max(200),
  city: z.string().trim().max(120),
  from: z.string().trim().max(40),
  to: z.string().trim().max(40),
  description: z.string().max(10000),
  skills: z.array(z.string().trim().max(80)).max(50),
};

export const ExperienceCreateSchema = z.object({
  role: fields.role,
  company: fields.company,
  city: fields.city.default(''),
  from: fields.from.default(''),
  to: fields.to.default(''),
  description: fields.description.default(''),
  skills: fields.skills.default([]),
});
export const ExperiencePatchSchema = z.object(fields).partial();

const LIMIT = 200;

export async function listExperiences(userId: string) {
  return db.query.experiences.findMany({ where: eq(E.userId, userId), orderBy: [desc(E.updatedAt)], limit: LIMIT });
}

export async function createExperience(userId: string, input: z.infer<typeof ExperienceCreateSchema>) {
  const [row] = await db.insert(E).values({ ...input, userId }).returning();
  return row;
}

export async function updateExperience(userId: string, id: string, patch: z.infer<typeof ExperiencePatchSchema>) {
  const [row] = await db.update(E).set({ ...patch, updatedAt: new Date() })
    .where(and(eq(E.id, id), eq(E.userId, userId))).returning();
  if (!row) throw new HttpError(404, 'NOT_FOUND');
  return row;
}

export async function deleteExperience(userId: string, id: string) {
  const rows = await db.delete(E).where(and(eq(E.id, id), eq(E.userId, userId))).returning({ id: E.id });
  if (!rows.length) throw new HttpError(404, 'NOT_FOUND');
  return { ok: true as const };
}
