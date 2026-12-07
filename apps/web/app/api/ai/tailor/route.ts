import { body, open } from '@/lib/api';
import { aiRateLimit } from '@/lib/ratelimit';
import { TailorRequest, tailorResume } from '@/lib/ai/features/tailor';

export const maxDuration = 90;

export const POST = open(async (req) => {
  aiRateLimit(req);
  return tailorResume(await body(req, TailorRequest), req.signal);
});
