import { authed, body } from '@/lib/api';
import { aiUserLimit } from '@/lib/ratelimit';
import { RewriteFieldRequest, rewriteField } from '@/lib/ai/features/optimize';

export const maxDuration = 60;

export const POST = authed(async (req, { user }) => {
  aiUserLimit(req, user.id);
  return rewriteField(await body(req, RewriteFieldRequest), req.signal);
});
