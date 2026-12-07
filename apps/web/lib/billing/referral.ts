import 'server-only';
import { eq, sql } from 'drizzle-orm';
import { db, schema } from '@/db';

export const REFERRAL_COOKIE = 'pc_ref';
export const REFERRAL_REWARD = 3;

/** Called once, when an account is created. Links the invitee to the
 *  referrer and credits the referrer. Safe against every abuse the old
 *  /referral/claim allowed: the code must exist, you cannot refer yourself,
 *  an invitee can only be referred once (unique invitee_id), and the reward
 *  is keyed on the referral id so it cannot be paid twice. */
export async function applyReferral(inviteeId: string, code: string | undefined) {
  if (!code) return;
  const referrer = await db.query.profiles.findFirst({
    where: eq(schema.profiles.referralCode, code.toUpperCase().slice(0, 12)),
    columns: { id: true },
  });
  if (!referrer || referrer.id === inviteeId) return;
  await db.transaction(async (tx) => {
    const [ref] = await tx.insert(schema.referrals)
      .values({ referrerId: referrer.id, inviteeId, rewardedAt: new Date() })
      .onConflictDoNothing()
      .returning({ id: schema.referrals.id });
    if (!ref) return;
    await tx.insert(schema.creditsLedger)
      .values({ userId: referrer.id, delta: REFERRAL_REWARD, reason: 'referral', ref: ref.id })
      .onConflictDoNothing();
  });
}

export async function referralStats(userId: string) {
  const [p, [stats]] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(schema.profiles.id, userId), columns: { referralCode: true } }),
    db.select({
      invited: sql<number>`count(*)::int`,
      rewarded: sql<number>`count(${schema.referrals.rewardedAt})::int`,
    }).from(schema.referrals).where(eq(schema.referrals.referrerId, userId)),
  ]);
  const code = p?.referralCode ?? '';
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://prontocurriculum.it').replace(/\/$/, '');
  return { code, link: `${site}/?ref=${code}`, invited: stats?.invited ?? 0, rewarded: stats?.rewarded ?? 0, reward: REFERRAL_REWARD };
}
