import { authed, body } from '@/lib/api';
import { onboard } from '@/lib/auth/onboard';
import { me, ProfilePatchSchema, updateProfile } from '@/lib/profile/repo';

export const GET = authed(async (_req, { user }) => {
  await onboard(user);
  return me(user.id);
});

export const PATCH = authed(async (req, { user }) => {
  const patch = await body(req, ProfilePatchSchema);
  await onboard(user);
  return updateProfile(user.id, patch);
});
