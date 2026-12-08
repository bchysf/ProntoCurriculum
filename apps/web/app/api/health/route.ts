import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* Liveness for the deploy: which env var the database connection comes from,
   whether it connects, and whether the app schema exists. Never returns a
   host, user or password: error text is scrubbed before it leaves. */
export async function GET() {
  const out: Record<string, unknown> = {
    dbVars: ['POSTGRES_URL', 'POSTGRES_PRISMA_URL', 'POSTGRES_HOST', 'DATABASE_URL', 'POSTGRES_URL_NON_POOLING'].filter((k) => process.env[k]),
    supabaseConfigured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  };
  let secret: string[] = [];
  try {
    const { dbTarget, db } = await import('@/db');
    const t = dbTarget();
    secret = [t.password, t.host, t.user].filter(Boolean);
    out.source = t.source;
    out.pooled = t.host.endsWith('.pooler.supabase.com');
    out.port = t.port;
    // Whether the chosen database is the same Supabase project as auth.
    const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://x').hostname.split('.')[0];
    out.sameProject = t.user.endsWith(`.${ref}`) || t.host.includes(ref);
    out.supabaseHost = t.host.endsWith('.supabase.com') || t.host.endsWith('.supabase.co');
    const r = await db.execute<{ ok: boolean }>(sql`select to_regclass('app.resumes') is not null as ok`);
    out.db = 'ok';
    out.schema = Boolean(r[0]?.ok);
  } catch (err) {
    // Drizzle wraps the driver error; the useful part is its cause.
    const outer = err as { cause?: unknown };
    const e = (outer.cause ?? err) as { code?: string; message?: string };
    let msg = String(e.message ?? err).slice(0, 160);
    for (const s of secret) msg = msg.split(s).join('***');
    out.db = 'error';
    out.code = e.code ?? null;
    out.reason = msg;
  }
  const healthy = out.db === 'ok' && out.schema === true && out.supabaseConfigured === true;
  return NextResponse.json(out, { status: healthy ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
