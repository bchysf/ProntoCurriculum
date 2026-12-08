import 'server-only';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/* Supabase pooler: no prepared statements, TLS required. Query params
   (sslmode, uselibpqcompat) are ignored because postgres.js takes TLS
   settings as options instead. */

export type DbTarget = { host: string; port: number; user: string; password: string; database: string; source: string };

/** Parses postgres://user:password@host:port/db by hand, because pasted
 *  passwords often contain unencoded @ / # ? characters that make `new URL`
 *  fail. The password runs up to the last "@". */
export function parseDbUrl(raw: string | undefined, source: string): DbTarget | null {
  if (!raw) return null;
  const v = raw.trim().replace(/^["']|["']$/g, '');
  const m = /^postgres(?:ql)?:\/\/([^:@/]+)(?::(.*))?@([^@/:?#]+)(?::(\d+))?(?:\/([^?#]*))?/.exec(v);
  if (!m) return null;
  const dec = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
  return {
    user: dec(m[1]),
    password: dec(m[2] ?? ''),
    host: m[3],
    port: Number(m[4] || 5432),
    database: dec(m[5] || 'postgres'),
    source,
  };
}

/** The Supabase project ref ("abcd" in abcd.supabase.co): used to prefer the
 *  connection that belongs to the same project as auth. */
function projectRef() {
  const u = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return u && URL.canParse(u) ? new URL(u).hostname.split('.')[0] : '';
}

/* Production gets only the Supabase integration's POSTGRES_* variables; a
   local .env may also set DATABASE_URL. Every usable candidate is collected;
   the one pointing at the app's own Supabase project wins. */
export function dbTarget(): DbTarget {
  const e = process.env;
  // The integration's POSTGRES_* values are maintained by Supabase itself (the
  // database is created from Vercel Storage), so they come first; a hand-set
  // DATABASE_URL can point at a stale pooler.
  const candidates = [
    parseDbUrl(e.POSTGRES_URL, 'POSTGRES_URL'),
    parseDbUrl(e.POSTGRES_PRISMA_URL, 'POSTGRES_PRISMA_URL'),
    e.POSTGRES_HOST && e.POSTGRES_USER && e.POSTGRES_PASSWORD
      ? { host: e.POSTGRES_HOST, port: 6543, user: e.POSTGRES_USER, password: e.POSTGRES_PASSWORD, database: e.POSTGRES_DATABASE || 'postgres', source: 'POSTGRES_HOST' }
      : null,
    parseDbUrl(e.DATABASE_URL, 'DATABASE_URL'),
    parseDbUrl(e.POSTGRES_URL_NON_POOLING, 'POSTGRES_URL_NON_POOLING'),
  ].filter((c): c is DbTarget => Boolean(c));
  const ref = projectRef();
  const ours = (c: DbTarget) => Boolean(ref) && (c.user.endsWith(`.${ref}`) || c.host.includes(ref));
  const target = candidates.find(ours) ?? candidates[0];
  if (!target) throw new Error('DATABASE_URL is not set');
  // Locally the transaction pooler (6543) wedges under concurrent queries from
  // one long-lived process; the session pooler on the same host does not.
  /* Supavisor's transaction mode (6543) can hand the pieces of pipelined
     queries to different server sessions, and postgres.js pipelines as soon as
     a request runs more queries at once than it has connections: the query
     then stalls until statement_timeout and the page hangs. Session mode
     (5432) keeps one server session per connection, so it always works. */
  if (target.host.endsWith('.pooler.supabase.com') && target.port === 6543) target.port = 5432;
  return target;
}

const globalForDb = globalThis as unknown as { sql?: ReturnType<typeof postgres> };

function client() {
  if (!globalForDb.sql) {
    const t = dbTarget();
    globalForDb.sql = postgres({
      host: t.host,
      port: t.port,
      user: t.user,
      password: t.password,
      database: t.database,
      prepare: false,
      ssl: 'require',
      // Session-mode slots are limited, so each Fluid instance keeps a small pool and frees it quickly.
      max: process.env.VERCEL ? 3 : 5,
      idle_timeout: process.env.VERCEL ? 5 : 20,
      max_lifetime: 60 * 10,
      connect_timeout: 10,
    });
  }
  return globalForDb.sql;
}

export const db = drizzle({ client: client(), schema, casing: 'snake_case' });
export { schema };
