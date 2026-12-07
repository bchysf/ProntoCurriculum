import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { db } from '@/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* Liveness for the deploy: is the database reachable, and does it have the
   app's schema. Reports booleans and a Postgres error code only, never
   connection details. */
export async function GET() {
  const out: Record<string, unknown> = {
    supabaseConfigured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  };
  try {
    const r = await db.execute<{ ok: boolean }>(sql`select to_regclass('app.resumes') is not null as ok`);
    out.db = 'ok';
    out.schema = Boolean(r[0]?.ok);
  } catch (err) {
    out.db = 'error';
    out.code = (err as { code?: string }).code ?? (err as Error).name;
  }
  const healthy = out.db === 'ok' && out.schema === true && out.supabaseConfigured === true;
  return NextResponse.json(out, { status: healthy ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
