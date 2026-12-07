import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { eq, or } from 'drizzle-orm';
import { db, schema } from '@/db';
import { HttpError } from '@/lib/api';

/** Deletes the Supabase auth user. app.profiles references auth.users with
 *  ON DELETE CASCADE, and every app table cascades from profiles. */
export async function deleteAccount(userId: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new HttpError(503, 'UNAVAILABLE', 'Eliminazione account non disponibile al momento.');
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error('[account] deleteUser failed', error.message);
    throw new HttpError(502, 'DELETE_FAILED', 'Non siamo riusciti a eliminare l\'account. Riprova o scrivici.');
  }
  // Belt and braces in case the FK to auth.users is ever missing.
  await db.delete(schema.profiles).where(eq(schema.profiles.id, userId));
  return { ok: true as const };
}

/** GDPR export: every row the user owns. */
export async function exportAccount(userId: string) {
  const [profile, experiences, resumes, applications, coverLetters, credits, referrals, publicProfile] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(schema.profiles.id, userId) }),
    db.query.experiences.findMany({ where: eq(schema.experiences.userId, userId) }),
    db.query.resumes.findMany({ where: eq(schema.resumes.userId, userId) }),
    db.query.applications.findMany({ where: eq(schema.applications.userId, userId) }),
    db.query.coverLetters.findMany({ where: eq(schema.coverLetters.userId, userId) }),
    db.query.creditsLedger.findMany({ where: eq(schema.creditsLedger.userId, userId) }),
    db.query.referrals.findMany({
      where: or(eq(schema.referrals.referrerId, userId), eq(schema.referrals.inviteeId, userId)),
    }),
    db.query.publicProfiles.findFirst({ where: eq(schema.publicProfiles.userId, userId) }),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    profile: profile ?? null,
    experiences,
    resumes,
    applications,
    coverLetters,
    creditsLedger: credits,
    // Other people's ids are not personal data of this user: keep only the role.
    referrals: referrals.map((r) => ({
      id: r.id,
      role: r.referrerId === userId ? 'referrer' : 'invitee',
      rewardedAt: r.rewardedAt,
      createdAt: r.createdAt,
    })),
    publicProfile: publicProfile ?? null,
  };
}
