import { body, open } from '@/lib/api';
import { aiRateLimit } from '@/lib/ratelimit';
import { ParseRequest, parseResume } from '@/lib/ai/features/parse';

export const maxDuration = 60;

export const POST = open(async (req) => {
  aiRateLimit(req);
  return parseResume(await body(req, ParseRequest), req.signal);
});
