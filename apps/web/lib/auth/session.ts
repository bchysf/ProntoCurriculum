import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { supabaseServer } from '@/lib/supabase/server';
import { db, schema } from '@/db';
import { referralCode } from './referral-code';

export type SessionUser = { id: string; email: string };

/** Verified user for this request (JWT signature checked via getClaims), or null. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getClaims();
  const c = data?.claims;
  if (!c?.sub) return null;
  return { id: c.sub, email: (c.email as string) ?? '' };
});

/** For pages: signed-in user or redirect to /accedi. */
export async function requireUser(next?: string): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect(next ? `/accedi?next=${encodeURIComponent(next)}` : '/accedi');
  return user;
}

/** Creates the profile row on first sight. Returns true when it was new. */
export async function ensureProfile(user: SessionUser, meta?: { firstName?: string; lastName?: string }) {
  const existing = await db.query.profiles.findFirst({ where: eq(schema.profiles.id, user.id), columns: { id: true } });
  if (existing) return false;
  const inserted = await db.insert(schema.profiles).values({
    id: user.id,
    email: user.email,
    firstName: meta?.firstName ?? '',
    lastName: meta?.lastName ?? '',
    referralCode: referralCode(),
  }).onConflictDoNothing().returning({ id: schema.profiles.id });
  if (!inserted.length) return false;
  // Every new account gets one free export.
  await db.insert(schema.creditsLedger).values({ userId: user.id, delta: 1, reason: 'trial', ref: user.id }).onConflictDoNothing();
  return true;
}
