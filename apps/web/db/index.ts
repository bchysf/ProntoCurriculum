import 'server-only';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/* Supabase's transaction pooler: no prepared statements, TLS required.
   libpq-style query params (sslmode, uselibpqcompat) are stripped because
   postgres.js takes TLS settings as options instead. */
/** The Supabase project ref ("abcd…" in abcd….supabase.co), used to pick the
 *  connection string that belongs to the same project as auth. */
function projectRef() {
  const u = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return u && URL.canParse(u) ? new URL(u).hostname.split('.')[0] : '';
}

/* The production project carries both a DATABASE_URL left over from the old
   app and the Supabase integration's POSTGRES_URL. Prefer whichever points
   at the same Supabase project the app authenticates against. */
export function connectionString() {
  const candidates = [process.env.DATABASE_URL, process.env.POSTGRES_URL]
    .filter((v): v is string => Boolean(v && URL.canParse(v)))
    .map((v) => new URL(v));
  const ref = projectRef();
  const url = candidates.find((u) => ref && (u.username.endsWith(`.${ref}`) || u.hostname.includes(ref))) ?? candidates[0];
  if (!url) throw new Error('DATABASE_URL is not set');
  url.search = '';
  // Locally the transaction pooler (6543) wedges under concurrent queries from
  // one long-lived process; the session pooler on the same host does not.
  if (!process.env.VERCEL && url.hostname.endsWith('.pooler.supabase.com') && url.port === '6543') url.port = '5432';
  return url.toString();
}

const globalForDb = globalThis as unknown as { sql?: ReturnType<typeof postgres> };

function client() {
  globalForDb.sql ??= postgres(connectionString(), {
    prepare: false,
    ssl: 'require',
    max: process.env.VERCEL ? 1 : 5,
    idle_timeout: 20,
  });
  return globalForDb.sql;
}

export const db = drizzle({ client: client(), schema, casing: 'snake_case' });
export { schema };
