import 'server-only';

import { createHash } from 'node:crypto';
import { getCache, waitUntil } from '@vercel/functions';
import { fetchJson } from './shared';

/* Whole-board feeds (Greenhouse, Lever, Ashby), shared by every server
   instance through Vercel's Runtime Cache. Without it each new instance
   downloads 90+ boards itself, and its first searches answer before most have
   arrived. Items are capped at 2 MB, so a feed is stored as text in pieces:
   the pieces first, then a small head naming how many there are, so a reader
   never sees a head whose pieces are missing. Locally the cache is in memory. */

const TTL_SECONDS = 30 * 60;
const PIECE = 500_000; // characters; well under 2 MB once serialised

type Head = { n: number };

function cache() {
  try { return getCache({ namespace: 'jobfeed' }); } catch { return null; }
}

async function read(key: string): Promise<string | null> {
  const c = cache();
  if (!c) return null;
  try {
    const head = (await c.get(key)) as Head | undefined;
    if (!head || !Number.isInteger(head.n) || head.n < 1 || head.n > 64) return null;
    const parts = await Promise.all(Array.from({ length: head.n }, (_, i) => c.get(`${key}.${i}`)));
    return parts.every((p) => typeof p === 'string') ? (parts as string[]).join('') : null;
  } catch { return null; }
}

async function write(key: string, text: string): Promise<void> {
  const c = cache();
  if (!c) return;
  const n = Math.ceil(text.length / PIECE);
  if (n > 64) return; // absurdly large: not worth sharing
  await Promise.all(Array.from({ length: n }, (_, i) => c.set(`${key}.${i}`, text.slice(i * PIECE, (i + 1) * PIECE), { ttl: TTL_SECONDS + 60 })));
  await c.set(key, { n } satisfies Head, { ttl: TTL_SECONDS, name: 'job board feed' });
}

/** fetchJson for a whole board, read from the shared cache when another
    instance fetched it in the last 30 minutes. */
export async function sharedJson<T>(provider: string, url: string, signal: AbortSignal): Promise<T> {
  const key = createHash('sha1').update(url).digest('hex');
  const hit = await read(key);
  if (hit) {
    try { return JSON.parse(hit) as T; } catch { /* corrupt: fetch again */ }
  }
  const data = await fetchJson<T>(provider, url, { signal });
  const text = JSON.stringify(data);
  waitUntil(write(key, text).catch(() => undefined));
  return data;
}
