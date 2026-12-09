import { open } from '@/lib/api';
import { clientIp, rateLimit } from '@/lib/ratelimit';
import { loadCandidate } from '@/lib/jobs/candidate';
import { parseQuery } from '@/lib/jobs/query';
import { ctxOf, runSearch } from '@/lib/jobs/service';

export const maxDuration = 30;

/* Search every board for one country. Open to everyone; signed in, each job
   also gets a match score against the user's profile. */
export const GET = open(async (req, { user }) => {
  rateLimit(req, { bucket: 'jobs', limit: 90, windowMs: 10 * 60_000 });
  const q = parseQuery(req.url);
  const cand = user ? await loadCandidate(user.id, q.locale, q.country).catch(() => null) : null;
  return runSearch(req.url, ctxOf(req, clientIp(req)), cand);
});
