import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { supabaseServer } from '@/lib/supabase/server';
import { db, schema } from '@/db';
import { referralCode } from './referral-code';
import { localeOfPath } from '@/lib/i18n/config';
import { href } from '@/lib/i18n/routes';

export type SessionUser = { id: string; email: string };

/** Verified user for this request (JWT signature checked via getClaims), or null. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getClaims();
  const c = data?.claims;
  if (!c?.sub) return null;
  return { id: c.sub, email: (c.email as string) ?? '' };
});

/** For pages: signed-in user, or a redirect to the login page of the site
 *  that `next` belongs to. */
export async function requireUser(next?: string): Promise<SessionUser> {
  const user = await getUser();
  if (!user) {
    const login = href('login', localeOfPath(next ?? '/'));
    redirect(next ? `${login}?next=${encodeURIComponent(next)}` : login);
  }
  return user;
}

/** Creates the profile row on first sight. Returns true when it was new. */
export async function ensureProfile(user: SessionUser, meta?: { firstName?: string; lastName?: string; locale?: 'it' | 'en' }) {
  const existing = await db.query.profiles.findFirst({ where: eq(schema.profiles.id, user.id), columns: { id: true } });
  if (existing) return false;
  const inserted = await db.insert(schema.profiles).values({
    id: user.id,
    email: user.email,
    firstName: meta?.firstName ?? '',
    lastName: meta?.lastName ?? '',
    locale: meta?.locale ?? 'it',
    targetCountry: meta?.locale === 'en' ? 'gb' : 'it',
    referralCode: referralCode(),
  }).onConflictDoNothing().returning({ id: schema.profiles.id });
  if (!inserted.length) return false;
  // Every new account gets one free export.
  await db.insert(schema.creditsLedger).values({ userId: user.id, delta: 1, reason: 'trial', ref: user.id }).onConflictDoNothing();
  return true;
}
