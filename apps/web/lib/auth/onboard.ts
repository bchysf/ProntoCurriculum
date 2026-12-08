import 'server-only';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import { ensureProfile, type SessionUser } from './session';
import { applyReferral, REFERRAL_COOKIE } from '@/lib/billing/referral';
import { sendWelcome } from '@/lib/email/send';

/** Idempotent first-run setup, called from the OAuth callback and from the
 *  private area (password sign-ups without email confirmation never pass
 *  through the callback). Returns true the first time only. */
export async function onboard(user: SessionUser, meta?: { firstName?: string; lastName?: string; locale?: 'it' | 'en' }) {
  const isNew = await ensureProfile(user, meta);
  if (!isNew) return false;
  const store = await cookies();
  await applyReferral(user.id, store.get(REFERRAL_COOKIE)?.value);
  after(() => sendWelcome(user.id));
  return true;
}
