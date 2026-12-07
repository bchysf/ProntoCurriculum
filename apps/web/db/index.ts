import 'server-only';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/* Supabase's transaction pooler: no prepared statements, TLS required.
   libpq-style query params (sslmode, uselibpqcompat) are stripped because
   postgres.js takes TLS settings as options instead. */
function connectionString() {
  // POSTGRES_URL is what the Vercel Supabase integration sets.
  const raw = [process.env.DATABASE_URL, process.env.POSTGRES_URL].find((v) => v && URL.canParse(v));
  if (!raw) throw new Error('DATABASE_URL is not set');
  const url = new URL(raw);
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
