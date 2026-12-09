import 'server-only';
import { cache } from 'react';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';

/* Site admins come from ADMIN_EMAILS (comma-separated). An admin downloads
   without spending credits and every CV of theirs counts as unlocked. */

function adminEmails(): Set<string> {
  return new Set((process.env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean));
}

export function isAdminEmail(email: string | null | undefined): boolean {
  return Boolean(email) && adminEmails().has(email!.toLowerCase());
}

/** Looks the account's email up once per request. */
export const isAdminUser = cache(async (userId: string): Promise<boolean> => {
  if (adminEmails().size === 0) return false;
  const p = await db.query.profiles.findFirst({ where: eq(schema.profiles.id, userId), columns: { email: true } });
  return isAdminEmail(p?.email);
});
