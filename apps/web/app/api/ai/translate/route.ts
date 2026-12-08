import { authed, body } from '@/lib/api';
import { aiUserLimit } from '@/lib/ratelimit';
import { TranslateRequest, translateResume } from '@/lib/ai/features/translate';

export const maxDuration = 120;

export const POST = authed(async (req, { user }) => {
  aiUserLimit(req, user.id);
  return translateResume(await body(req, TranslateRequest), req.signal);
});
