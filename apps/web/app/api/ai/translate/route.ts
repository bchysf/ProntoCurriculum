import { body, open } from '@/lib/api';
import { aiRateLimit } from '@/lib/ratelimit';
import { TranslateRequest, translateResume } from '@/lib/ai/features/translate';

export const maxDuration = 120;

export const POST = open(async (req) => {
  aiRateLimit(req);
  return translateResume(await body(req, TranslateRequest), req.signal);
});
