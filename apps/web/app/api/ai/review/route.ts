import { body, open } from '@/lib/api';
import { aiRateLimit } from '@/lib/ratelimit';
import { ReviewRequest, reviewResume } from '@/lib/ai/features/review';

export const maxDuration = 90;

export const POST = open(async (req) => {
  aiRateLimit(req);
  return reviewResume(await body(req, ReviewRequest), req.signal);
});
