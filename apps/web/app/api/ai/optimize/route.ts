import { authed, body } from '@/lib/api';
import { aiUserLimit } from '@/lib/ratelimit';
import { OptimizeRequest, optimizeResume } from '@/lib/ai/features/optimize';

export const maxDuration = 120;

export const POST = authed(async (req, { user }) => {
  aiUserLimit(req, user.id);
  return optimizeResume(await body(req, OptimizeRequest), req.signal);
});
