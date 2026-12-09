import { authed, HttpError } from '@/lib/api';
import { clientIp, rateLimit } from '@/lib/ratelimit';
import { loadCandidate } from '@/lib/jobs/candidate';
import { parseQuery } from '@/lib/jobs/query';
import { ctxOf, runForYou } from '@/lib/jobs/service';

export const maxDuration = 30;

export const GET = authed(async (req, { user }) => {
  rateLimit(req, { bucket: 'jobs', limit: 90, windowMs: 10 * 60_000 });
  const q = parseQuery(req.url);
  const cand = await loadCandidate(user.id, q.locale, q.country);
  if (!cand) throw new HttpError(404, 'NO_PROFILE');
  return runForYou(req.url, ctxOf(req, clientIp(req)), cand);
});
