import { authed, body } from '@/lib/api';
import { aiUserLimit } from '@/lib/ratelimit';
import { FetchJobRequest, fetchJob } from '@/lib/ai/features/fetchJob';

export const maxDuration = 30;

export const POST = authed(async (req, { user }) => {
  aiUserLimit(req, user.id);
  return fetchJob(await body(req, FetchJobRequest));
});
