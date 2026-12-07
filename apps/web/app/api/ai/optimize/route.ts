import { body, open } from '@/lib/api';
import { aiRateLimit } from '@/lib/ratelimit';
import { OptimizeRequest, optimizeResume } from '@/lib/ai/features/optimize';

export const maxDuration = 120;

export const POST = open(async (req) => {
  aiRateLimit(req);
  return optimizeResume(await body(req, OptimizeRequest), req.signal);
});
