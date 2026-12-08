import 'server-only';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { HttpError } from '@/lib/api';
import { balance } from '@/lib/billing/credits';
import { CV_DEFAULTS, isLocale, type Locale } from '@/lib/i18n/config';
import { EducationSchema, ExperienceSchema, ProfileDataSchema, emptyProfile, type ProfileData, type ResumeData } from '@/lib/resume/schema';
import { normaliseProfile, sizeProblem } from '@/lib/resume/normalise';
import { cvFromProfile, mergeIntoProfile, profileHasContent, upsertProfileItem } from './assemble';

/* The account's profile row: identity, preferences and the master profile
   (`master`), the content every CV is assembled from. */

type Row = typeof schema.profiles.$inferSelect;

/** The master profile, upgraded from the pre-`master` columns when empty. */
function masterOf(p: Row): ProfileData {
  const m = normaliseProfile(p.master ?? {});
  if (profileHasContent(m) || m.personal.firstName) return m;
  // Accounts created before the master profile existed.
  return normaliseProfile({
    personal: { firstName: p.firstName, lastName: p.lastName, title: p.headline, email: p.email, phone: p.phone, city: p.city, linkedin: p.linkedin, website: p.website },
    summary: p.summary,
    education: p.education ?? [],
    languages: p.languages ?? [],
    skillGroups: p.skills?.length ? [{ id: 'legacy', name: '', skills: p.skills }] : [],
  });
}

export async function getProfile(userId: string) {
  return db.query.profiles.findFirst({ where: eq(schema.profiles.id, userId) });
}

/** Shape returned by GET/PATCH /api/me. */
export async function me(userId: string) {
  const [p, credits] = await Promise.all([getProfile(userId), balance(userId)]);
  if (!p) throw new HttpError(404, 'NOT_FOUND');
  const master = masterOf(p);
  // The account email fills the profile's contact email until the user sets one.
  if (!master.personal.email) master.personal.email = p.email;
  return {
    id: p.id,
    email: p.email,
    firstName: master.personal.firstName || p.firstName,
    lastName: master.personal.lastName || p.lastName,
    locale: (isLocale(p.locale) ? p.locale : 'it') as Locale,
    targetCountry: p.targetCountry,
    credits,
    referralCode: p.referralCode,
    profile: master,
    profileUpdatedAt: p.updatedAt,
  };
}
export type Me = Awaited<ReturnType<typeof me>>;

export const AccountPatchSchema = z.object({
  locale: z.enum(['it', 'en']),
  targetCountry: z.string().trim().toLowerCase().regex(/^[a-z]{2}$/),
}).partial();

export async function updateAccount(userId: string, patch: z.infer<typeof AccountPatchSchema>) {
  if (Object.keys(patch).length) await db.update(schema.profiles).set(patch).where(eq(schema.profiles.id, userId));
  return me(userId);
}

export const ProfilePutSchema = z.object({
  profile: ProfileDataSchema,
  // The version the page started from: a newer stored profile means another
  // tab or a CV wrote to it meanwhile, and saving would undo that (409).
  baseUpdatedAt: z.iso.datetime({ offset: true }).optional(),
  force: z.boolean().optional(),
});

/** Saves the whole master profile (the profile page autosaves like the editor). */
export async function saveProfile(userId: string, profile: ProfileData, guard?: { baseUpdatedAt?: string; force?: boolean }) {
  if (guard?.baseUpdatedAt && !guard.force) {
    const cur = await db.query.profiles.findFirst({ where: eq(schema.profiles.id, userId), columns: { updatedAt: true } });
    if (cur && cur.updatedAt.getTime() - new Date(guard.baseUpdatedAt).getTime() > 1000) {
      throw new HttpError(409, 'CONFLICT', 'Il profilo è stato modificato in un’altra scheda.');
    }
  }
  const clean = normaliseProfile(profile);
  const problem = sizeProblem(clean);
  if (problem) throw new HttpError(413, problem, problem === 'PHOTO_TOO_LARGE' ? 'La foto è troppo pesante.' : 'Il profilo è troppo lungo.');
  const [row] = await db.update(schema.profiles).set({
    master: clean,
    // Kept in step for the account header and emails.
    firstName: clean.personal.firstName,
    lastName: clean.personal.lastName,
    updatedAt: new Date(),
  }).where(eq(schema.profiles.id, userId)).returning({ updatedAt: schema.profiles.updatedAt });
  if (!row) throw new HttpError(404, 'NOT_FOUND');
  return { updatedAt: row.updatedAt };
}

export const ProfileItemSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('experience'), item: ExperienceSchema }),
  z.object({ kind: z.literal('education'), item: EducationSchema }),
]);

/** "Update in profile" / "Save to profile" from a CV: writes one item over its
 *  profile original (matched by originId) or appends it. Reads the stored
 *  profile first, so edits made elsewhere are kept. Returns the profile id the
 *  CV item should now point to. */
export async function upsertProfileEntry(userId: string, entry: z.infer<typeof ProfileItemSchema>) {
  const p = await getProfile(userId);
  if (!p) throw new HttpError(404, 'NOT_FOUND');
  const master = masterOf(p);
  let id: string;
  if (entry.kind === 'experience') {
    const r = upsertProfileItem(master.experience, entry.item);
    master.experience = r.list; id = r.id;
  } else {
    const r = upsertProfileItem(master.education, entry.item);
    master.education = r.list; id = r.id;
  }
  const { updatedAt } = await saveProfile(userId, master);
  return { id, profile: normaliseProfile(master), updatedAt };
}

/** Adds what a CV has and the profile lacks (used by "Add to profile"). */
export async function mergeCvIntoProfile(userId: string, cv: ResumeData) {
  const p = await getProfile(userId);
  if (!p) throw new HttpError(404, 'NOT_FOUND');
  const { profile, added, total } = mergeIntoProfile(masterOf(p), cv);
  const updatedAt = total || !profileHasContent(masterOf(p)) ? (await saveProfile(userId, profile)).updatedAt : p.updatedAt;
  return { added, total, profile, updatedAt };
}

/** First CV becomes the profile, when the profile is still empty. */
export async function seedProfileIfEmpty(userId: string, cv: ResumeData) {
  const p = await getProfile(userId);
  if (!p || profileHasContent(masterOf(p))) return;
  await saveProfile(userId, mergeIntoProfile(masterOf(p), cv).profile);
}

/** Server-side default for a CV created without data: the whole profile. */
export async function assembleFromProfile(user: { id: string; email: string }): Promise<ResumeData> {
  const p = await getProfile(user.id);
  const locale: Locale = p && isLocale(p.locale) ? p.locale : 'it';
  const master = p ? masterOf(p) : emptyProfile();
  return cvFromProfile(master, {
    lang: CV_DEFAULTS[locale].lang,
    meta: { country: p?.targetCountry || CV_DEFAULTS[locale].country },
    email: user.email,
  });
}
