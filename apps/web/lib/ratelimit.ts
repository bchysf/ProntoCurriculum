import 'server-only';
import { HttpError } from '@/lib/api';

/* Per-IP sliding-window rate limit, in memory. Good enough to stop a single
   client hammering the AI routes; on serverless every instance keeps its own
   counters, so the effective limit is per instance, not global. */

type Opts = { bucket?: string; limit?: number; windowMs?: number };

const hits = new Map<string, number[]>();
let lastSweep = 0;

export function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

function sweep(now: number, windowMs: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, list] of hits) {
    const fresh = list.filter((t) => now - t < windowMs);
    if (fresh.length) hits.set(key, fresh);
    else hits.delete(key);
  }
}

/** Throws HttpError 429 when the caller's IP exceeded `limit` calls in `windowMs`. */
export function rateLimit(req: Request, { bucket = 'ai', limit = 30, windowMs = 15 * 60_000 }: Opts = {}) {
  const now = Date.now();
  sweep(now, windowMs);
  const key = `${bucket}:${clientIp(req)}`;
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= limit) {
    const retryMin = Math.max(1, Math.ceil((windowMs - (now - list[0])) / 60_000));
    hits.set(key, list);
    throw new HttpError(429, 'RATE_LIMITED', `Troppe richieste. Riprova tra ${retryMin} minuti.`);
  }
  list.push(now);
  hits.set(key, list);
}

/** The limit shared by every /api/ai route: 30 calls per 15 minutes per IP. */
export const aiRateLimit = (req: Request) => rateLimit(req, { bucket: 'ai', limit: 30, windowMs: 15 * 60_000 });

/** Per-account limit for the signed-in AI routes: 80 calls per hour per user,
 *  on top of the per-IP limit (a shared office IP still has its own budget). */
export function aiUserLimit(req: Request, userId: string) {
  aiRateLimit(req);
  const now = Date.now();
  const windowMs = 60 * 60_000;
  const key = `ai-user:${userId}`;
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= 80) {
    const retryMin = Math.max(1, Math.ceil((windowMs - (now - list[0])) / 60_000));
    hits.set(key, list);
    throw new HttpError(429, 'RATE_LIMITED', `Troppe richieste. Riprova tra ${retryMin} minuti.`);
  }
  list.push(now);
  hits.set(key, list);
}
