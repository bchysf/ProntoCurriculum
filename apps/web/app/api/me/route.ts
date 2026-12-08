import { authed, body } from '@/lib/api';
import { onboard } from '@/lib/auth/onboard';
import { AccountPatchSchema, me, updateAccount } from '@/lib/profile/repo';

/* The account: identity, credits, preferences and the master profile.
   The profile itself is saved through /api/me/profile. */

export const GET = authed(async (req, { user }) => {
  // ?lang=en from the English sign-up form: a first-time profile is created with that locale.
  await onboard(user, new URL(req.url).searchParams.get('lang') === 'en' ? { locale: 'en' } : undefined);
  return me(user.id);
});

export const PATCH = authed(async (req, { user }) => {
  const patch = await body(req, AccountPatchSchema);
  await onboard(user);
  return updateAccount(user.id, patch);
});
