import { authed, body } from '@/lib/api';
import { aiUserLimit } from '@/lib/ratelimit';
import { CoverLetterRequest, generateCoverLetter } from '@/lib/ai/features/coverLetter';

export const maxDuration = 60;

export const POST = authed(async (req, { user }) => {
  aiUserLimit(req, user.id);
  return generateCoverLetter(await body(req, CoverLetterRequest), req.signal);
});
