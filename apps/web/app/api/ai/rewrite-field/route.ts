import { body, open } from '@/lib/api';
import { aiRateLimit } from '@/lib/ratelimit';
import { RewriteFieldRequest, rewriteField } from '@/lib/ai/features/optimize';

export const maxDuration = 60;

export const POST = open(async (req) => {
  aiRateLimit(req);
  return rewriteField(await body(req, RewriteFieldRequest), req.signal);
});
