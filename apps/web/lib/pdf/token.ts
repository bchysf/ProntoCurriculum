import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

/* Short-lived signed ticket that lets headless Chromium open the print view
   of one resume without the user's cookies. */
type Ticket = { rid: string; uid: string; exp: number; wm: 0 | 1 };

// Falls back to a key derived from a server-only Supabase secret, so a project
// that only has the Supabase integration's variables still works.
const secret = () => {
  const s = process.env.RENDER_TOKEN_SECRET;
  if (s) return s;
  const base = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_JWT_SECRET || process.env.SUPABASE_SECRET_KEY;
  if (!base) throw new Error('RENDER_TOKEN_SECRET is not set');
  return createHmac('sha256', base).update('pronto-render-ticket').digest('base64url');
};

const sign = (payload: string) => createHmac('sha256', secret()).update(payload).digest('base64url');

export function issueTicket(rid: string, uid: string, watermark: boolean, ttlSeconds = 60) {
  const payload = Buffer.from(JSON.stringify({ rid, uid, exp: Math.floor(Date.now() / 1000) + ttlSeconds, wm: watermark ? 1 : 0 } satisfies Ticket)).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function readTicket(token: string | undefined): Ticket | null {
  if (!token) return null;
  const [payload, mac] = token.split('.');
  if (!payload || !mac) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const t = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Ticket;
    return t.exp > Date.now() / 1000 ? t : null;
  } catch {
    return null;
  }
}
