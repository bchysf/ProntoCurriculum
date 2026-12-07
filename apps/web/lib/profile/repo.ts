import 'server-only';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { HttpError } from '@/lib/api';
import { balance } from '@/lib/billing/credits';
import { EducationSchema, LanguageSchema } from '@/lib/resume/schema';

const str = (max = 300) => z.string().trim().max(max);

export const ProfilePatchSchema = z.object({
  firstName: str(80),
  lastName: str(80),
  headline: str(160),
  phone: str(40),
  city: str(120),
  linkedin: str(300),
  website: str(300),
  summary: str(4000),
  skills: z.array(str(80)).max(100),
  education: z.array(EducationSchema).max(30),
  languages: z.array(LanguageSchema).max(30),
}).partial();
export type ProfilePatch = z.infer<typeof ProfilePatchSchema>;

export async function getProfile(userId: string) {
  return db.query.profiles.findFirst({ where: eq(schema.profiles.id, userId) });
}

/** Shape returned by GET/PATCH /api/me. */
export async function me(userId: string) {
  const [p, credits] = await Promise.all([getProfile(userId), balance(userId)]);
  if (!p) throw new HttpError(404, 'NOT_FOUND');
  return {
    id: p.id,
    email: p.email,
    firstName: p.firstName,
    lastName: p.lastName,
    headline: p.headline,
    phone: p.phone,
    city: p.city,
    linkedin: p.linkedin,
    website: p.website,
    summary: p.summary,
    skills: p.skills,
    education: p.education,
    languages: p.languages,
    credits,
    referralCode: p.referralCode,
  };
}

export async function updateProfile(userId: string, patch: ProfilePatch) {
  if (Object.keys(patch).length) {
    await db.update(schema.profiles).set(patch).where(eq(schema.profiles.id, userId));
  }
  return me(userId);
}
