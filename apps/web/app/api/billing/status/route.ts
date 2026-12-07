import { authed } from '@/lib/api';
import { balance, unlockedResumeIds } from '@/lib/billing/credits';

export const GET = authed(async (_req, { user }) => {
  const [credits, ids] = await Promise.all([balance(user.id), unlockedResumeIds(user.id)]);
  return { credits, unlockedResumeIds: ids };
});
