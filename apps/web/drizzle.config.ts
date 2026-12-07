import { defineConfig } from 'drizzle-kit';

const url = new URL(process.env.DIRECT_DATABASE_URL ?? process.env.DATABASE_URL ?? '');
url.search = '';

export default defineConfig({
  schema: './db/schema.ts',
  out: './db/migrations',
  dialect: 'postgresql',
  schemaFilter: ['app'],
  dbCredentials: { url: url.toString(), ssl: 'require' },
});
