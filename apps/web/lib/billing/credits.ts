import 'server-only';
import { and, eq, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { isAdminUser } from '@/lib/auth/admin';
import { UNLIMITED_CREDITS } from './limits';

export async function balance(userId: string) {
  if (await isAdminUser(userId)) return UNLIMITED_CREDITS;
  const [r] = await db.select({ n: sql<number>`coalesce(sum(${schema.creditsLedger.delta}), 0)::int` })
    .from(schema.creditsLedger).where(eq(schema.creditsLedger.userId, userId));
  return r?.n ?? 0;
}

/** A resume is unlocked once a credit was spent on it; re-downloads after
 *  edits are free. */
export async function isUnlocked(userId: string, resumeId: string) {
  if (await isAdminUser(userId)) return true;
  const row = await db.query.creditsLedger.findFirst({
    where: and(eq(schema.creditsLedger.userId, userId), eq(schema.creditsLedger.reason, 'spend'), eq(schema.creditsLedger.ref, resumeId)),
    columns: { id: true },
  });
  return Boolean(row);
}

/** Spends one credit to unlock `resumeId`. Idempotent per resume, and
 *  serialised per user with an advisory lock so concurrent exports cannot
 *  overdraw. Returns false when there is no credit left. */
export async function unlockResume(userId: string, resumeId: string): Promise<boolean> {
  if (await isAdminUser(userId)) return true;
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
    const already = await tx.query.creditsLedger.findFirst({
      where: and(eq(schema.creditsLedger.userId, userId), eq(schema.creditsLedger.reason, 'spend'), eq(schema.creditsLedger.ref, resumeId)),
      columns: { id: true },
    });
    if (already) return true;
    const [r] = await tx.select({ n: sql<number>`coalesce(sum(${schema.creditsLedger.delta}), 0)::int` })
      .from(schema.creditsLedger).where(eq(schema.creditsLedger.userId, userId));
    if ((r?.n ?? 0) < 1) return false;
    await tx.insert(schema.creditsLedger).values({ userId, delta: -1, reason: 'spend', ref: resumeId });
    return true;
  });
}

/** Ids of resumes that already had a credit spent on them. */
export async function unlockedResumeIds(userId: string): Promise<string[]> {
  if (await isAdminUser(userId)) {
    const all = await db.select({ id: schema.resumes.id }).from(schema.resumes).where(eq(schema.resumes.userId, userId));
    return all.map((r) => r.id);
  }
  const rows = await db.select({ ref: schema.creditsLedger.ref }).from(schema.creditsLedger)
    .where(and(eq(schema.creditsLedger.userId, userId), eq(schema.creditsLedger.reason, 'spend')));
  return rows.map((r) => r.ref).filter((r): r is string => Boolean(r));
}
