import { authed } from '@/lib/api';
import { onboard } from '@/lib/auth/onboard';
import { referralStats } from '@/lib/billing/referral';

export const GET = authed(async (_req, { user }) => {
  await onboard(user);
  return referralStats(user.id);
});
