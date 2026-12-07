import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* Liveness for the deploy: which env var the database connection comes from,
   whether it connects, and whether the app schema exists. Never returns a
   host, user or password: error text is scrubbed before it leaves. */
export async function GET() {
  const out: Record<string, unknown> = {
    supabaseConfigured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  };
  let secret: string[] = [];
  try {
    const { dbTarget, db } = await import('@/db');
    const t = dbTarget();
    secret = [t.password, t.host, t.user].filter(Boolean);
    out.source = t.source;
    out.pooled = t.port === 6543;
    const r = await db.execute<{ ok: boolean }>(sql`select to_regclass('app.resumes') is not null as ok`);
    out.db = 'ok';
    out.schema = Boolean(r[0]?.ok);
  } catch (err) {
    const e = err as { code?: string; message?: string };
    let msg = String(e.message ?? err).slice(0, 160);
    for (const s of secret) msg = msg.split(s).join('***');
    out.db = 'error';
    out.code = e.code ?? null;
    out.reason = msg;
  }
  const healthy = out.db === 'ok' && out.schema === true && out.supabaseConfigured === true;
  return NextResponse.json(out, { status: healthy ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
