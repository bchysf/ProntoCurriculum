import 'server-only';

import { createHash } from 'node:crypto';
import { getCache, waitUntil } from '@vercel/functions';
import { htmlToText } from '../text';
import { fetchJson } from './shared';

/* Whole-board feeds (Greenhouse, Lever, Ashby), shared by every server
   instance through Vercel's Runtime Cache. Without it each new instance
   downloads 90+ boards (over 250 MB of raw JSON) itself, and its first
   searches answer before most have arrived.

   What is shared is a trimmed copy: the same shape, but only the fields the
   loaders read and an excerpt of the ad as text (the whole ad loads when a
   job is opened, see fullText in each provider). A copy older than
   FRESH is still served, and refreshed in the background, until STALE.
   Items are capped at 2 MB, so a feed is stored as text in pieces: the
   pieces first, then a small head naming how many there are, so a reader
   never sees a head whose pieces are missing. Locally the cache is in memory. */

const FRESH_MS = 30 * 60_000;
const STALE_SECONDS = 6 * 60 * 60;
const PIECE = 400_000; // characters; well under 2 MB once serialised

type Head = { n: number; at: number };

function cache() {
  try { return getCache({ namespace: 'jobfeed2' }); } catch { return null; }
}

async function read(key: string): Promise<{ text: string; at: number } | null> {
  const c = cache();
  if (!c) return null;
  try {
    const head = (await c.get(key)) as Head | undefined;
    if (!head || !Number.isInteger(head.n) || head.n < 1 || head.n > 64) return null;
    const parts = await Promise.all(Array.from({ length: head.n }, (_, i) => c.get(`${key}.${i}`)));
    return parts.every((p) => typeof p === 'string') ? { text: (parts as string[]).join(''), at: head.at || 0 } : null;
  } catch { return null; }
}

async function write(key: string, text: string): Promise<void> {
  const c = cache();
  if (!c) return;
  const n = Math.ceil(text.length / PIECE);
  if (n > 64) return; // absurdly large: not worth sharing
  await Promise.all(Array.from({ length: n }, (_, i) => c.set(`${key}.${i}`, text.slice(i * PIECE, (i + 1) * PIECE), { ttl: STALE_SECONDS + 60 })));
  await c.set(key, { n, at: Date.now() } satisfies Head, { ttl: STALE_SECONDS, name: 'job board feed' });
}

const refreshing = new Set<string>();

async function fetchAndShare<T>(provider: string, url: string, key: string, signal: AbortSignal, trim: (data: T) => T): Promise<T> {
  const data = trim(await fetchJson<T>(provider, url, { signal }));
  waitUntil(write(key, JSON.stringify(data)).catch(() => undefined));
  return data;
}

/** fetchJson for a whole board, read from the shared cache when another
    instance fetched it lately. `trim` shrinks the board before it is
    returned and shared, so a hit and a miss look the same to the caller. */
export async function sharedJson<T>(provider: string, url: string, signal: AbortSignal, trim: (data: T) => T): Promise<T> {
  const key = createHash('sha1').update(url).digest('hex');
  const hit = await read(key);
  if (hit) {
    try {
      const data = JSON.parse(hit.text) as T;
      if (Date.now() - hit.at > FRESH_MS && !refreshing.has(key)) {
        refreshing.add(key);
        waitUntil(
          fetchAndShare(provider, url, key, AbortSignal.timeout(30_000), trim)
            .catch(() => undefined)
            .finally(() => refreshing.delete(key)),
        );
      }
      return data;
    } catch { /* corrupt: fetch again */ }
  }
  return fetchAndShare(provider, url, key, signal, trim);
}

const HEAD = 1_500;
const EXTRA = 900;
// Lines worth keeping past the opening: pay (often at the very end of US and
// Canadian ads) and years of experience, which the classifier reads.
const KEY_LINE = /[$€£]\s?\d|\b(?:usd|cad|salary|pay range|compensation|base pay|per hour|hourly|years?)\b/i;

/** The opening of an ad plus its pay and experience lines, as plain text that
    htmlToText turns back into the same text: the loaders keep calling
    htmlToText on what they read. */
export function adExcerpt(html: string | null | undefined): string {
  const text = htmlToText(html);
  let out = text;
  if (text.length > HEAD + EXTRA) {
    const cut = text.lastIndexOf('\n', HEAD);
    const head = text.slice(0, cut > HEAD / 2 ? cut : HEAD).trimEnd();
    let extra = '';
    for (const line of text.slice(head.length).split('\n')) {
      if (!KEY_LINE.test(line) || line.length > 400) continue;
      if (extra.length + line.length > EXTRA) break;
      extra += `\n${line}`;
    }
    out = `${head}\n…${extra}`;
  }
  return out.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
