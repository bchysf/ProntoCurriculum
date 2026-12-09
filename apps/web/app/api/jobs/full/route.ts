import { NextResponse } from 'next/server';
import { open } from '@/lib/api';
import { rateLimit } from '@/lib/ratelimit';
import { runFullText } from '@/lib/jobs/service';

export const maxDuration = 15;

/* The whole text of one ad, for boards that only send a snippet when searched. */
export const GET = open(async (req) => {
  rateLimit(req, { bucket: 'jobs-full', limit: 120, windowMs: 10 * 60_000 });
  return NextResponse.json(await runFullText(req.url), { headers: { 'cache-control': 'private, max-age=3600' } });
});
