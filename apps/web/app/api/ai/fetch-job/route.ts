import { body, open } from '@/lib/api';
import { aiRateLimit } from '@/lib/ratelimit';
import { FetchJobRequest, fetchJob } from '@/lib/ai/features/fetchJob';

export const maxDuration = 30;

export const POST = open(async (req) => {
  aiRateLimit(req);
  return fetchJob(await body(req, FetchJobRequest));
});
