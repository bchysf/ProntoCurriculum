import { authed, body } from '@/lib/api';
import { aiUserLimit } from '@/lib/ratelimit';
import { TailorRequest, tailorResume } from '@/lib/ai/features/tailor';

export const maxDuration = 90;

export const POST = authed(async (req, { user }) => {
  aiUserLimit(req, user.id);
  return tailorResume(await body(req, TailorRequest), req.signal);
});
