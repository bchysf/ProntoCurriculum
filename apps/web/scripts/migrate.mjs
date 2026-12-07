// Applies db/migrations with postgres.js (drizzle-kit's pg driver fails
// silently against the Supabase pooler's TLS). Run: pnpm db:migrate
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';

const u = new URL(process.env.DIRECT_DATABASE_URL ?? process.env.DATABASE_URL);
u.search = '';
const sql = postgres(u.toString(), { ssl: 'require', prepare: false, max: 1, onnotice: () => {} });
try {
  await migrate(drizzle(sql), { migrationsFolder: new URL('../db/migrations', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), migrationsSchema: 'drizzle_app' });
  const t = await sql`select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app' and c.relkind='r' order by 1`;
  console.log(t.map((r) => `${r.relname}${r.relrowsecurity ? ' (rls)' : ''}`).join('\n'));
} finally {
  await sql.end();
}
