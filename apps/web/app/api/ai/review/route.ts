import { authed, body } from '@/lib/api';
import { aiUserLimit } from '@/lib/ratelimit';
import { ReviewRequest, reviewResume } from '@/lib/ai/features/review';

export const maxDuration = 90;

export const POST = authed(async (req, { user }) => {
  aiUserLimit(req, user.id);
  return reviewResume(await body(req, ReviewRequest), req.signal);
});
