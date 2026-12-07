import 'server-only';
import { promises as dns } from 'node:dns';
import { BlockList, isIP } from 'node:net';
import { z } from 'zod';
import { HttpError } from '@/lib/api';

/* Fetches a job posting page and returns its text. The URL comes from the
   user, so this is an SSRF surface: every hop (including redirects, which are
   followed manually) is DNS-resolved and refused when any address is private,
   loopback, link-local, CGNAT, multicast or reserved. */

const blocked = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked.addSubnet(net, prefix, 'ipv4');
for (const [net, prefix] of [
  ['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['2001:db8::', 32], ['64:ff9b::', 96],
] as const) blocked.addSubnet(net, prefix, 'ipv6');

function isPrivateIp(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) return blocked.check(ip, 'ipv4');
  if (v === 6) {
    // IPv4-mapped (::ffff:10.0.0.1) is checked as the IPv4 it maps to.
    const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
    if (mapped) return blocked.check(mapped[1], 'ipv4');
    return blocked.check(ip, 'ipv6');
  }
  return true;
}

const BLOCKED_HOSTNAMES = new Set(['localhost', 'metadata.google.internal', 'metadata', '169.254.169.254']);

async function validateUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new HttpError(400, 'INVALID_URL', 'URL non valido.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new HttpError(400, 'INVALID_URL', 'Solo URL http:// e https:// sono accettati.');
  if (url.username || url.password) throw new HttpError(400, 'URL_NOT_ALLOWED', 'URL non consentito.');
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (BLOCKED_HOSTNAMES.has(host) || host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local')) {
    throw new HttpError(400, 'URL_NOT_ALLOWED', 'URL non consentito.');
  }
  if (url.port && !['80', '443', '8080', '8443'].includes(url.port)) throw new HttpError(400, 'URL_NOT_ALLOWED', 'Porta non consentita.');

  let addresses: string[];
  if (isIP(host)) addresses = [host];
  else {
    try {
      addresses = (await dns.lookup(host, { all: true, verbatim: true })).map((a) => a.address);
    } catch {
      throw new HttpError(400, 'DNS_FAILED', "Impossibile risolvere il nome host dell'URL fornito.");
    }
  }
  if (!addresses.length || addresses.some(isPrivateIp)) {
    throw new HttpError(400, 'URL_NOT_ALLOWED', "URL non consentito: l'indirizzo risolve su una rete interna.");
  }
  return url;
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<(br|\/p|\/li|\/h[1-6]|\/div)\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const MAX_BYTES = 2_000_000;

async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      break;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

export const FetchJobRequest = z.object({ url: z.string().trim().min(1, 'URL mancante').max(2000) });
export type FetchJobRequest = z.input<typeof FetchJobRequest>;
export type FetchJobResponse = { text: string; url: string };

export async function fetchJob({ url: raw }: z.infer<typeof FetchJobRequest>): Promise<FetchJobResponse> {
  let url = await validateUrl(raw);
  let res: Response | null = null;
  try {
    for (let hop = 0; hop < 5; hop++) {
      res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'it-IT,it;q=0.9,en-US;q=0.8,en;q=0.7',
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
        cache: 'no-store',
      });
      const location = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
      if (!location) break;
      // Each redirect target is validated before it is requested.
      url = await validateUrl(new URL(location, url).toString()).catch(() => {
        throw new HttpError(400, 'URL_NOT_ALLOWED', 'Redirect verso URL non consentito.');
      });
      res = null;
    }
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(422, 'FETCH_FAILED', "Impossibile raggiungere l'URL. Incolla il testo dell'offerta manualmente.");
  }
  if (!res) throw new HttpError(422, 'TOO_MANY_REDIRECTS', "Troppi redirect. Incolla il testo dell'offerta manualmente.");
  if (!res.ok) throw new HttpError(422, 'FETCH_FAILED', `Il sito ha risposto con errore ${res.status}. Incolla il testo manualmente.`);

  const text = stripHtml(await readCapped(res)).slice(0, 8000);
  if (text.length < 100) throw new HttpError(422, 'NO_TEXT', 'Impossibile estrarre testo dalla pagina. Incolla il testo manualmente.');
  return { text, url: url.toString() };
}
