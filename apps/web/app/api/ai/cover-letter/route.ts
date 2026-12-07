import { body, open } from '@/lib/api';
import { aiRateLimit } from '@/lib/ratelimit';
import { CoverLetterRequest, generateCoverLetter } from '@/lib/ai/features/coverLetter';

export const maxDuration = 60;

export const POST = open(async (req) => {
  aiRateLimit(req);
  return generateCoverLetter(await body(req, CoverLetterRequest), req.signal);
});
