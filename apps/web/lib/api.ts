import 'server-only';
import { NextResponse } from 'next/server';
import type { ZodType } from 'zod';
import { getUser, type SessionUser } from '@/lib/auth/session';

export class HttpError extends Error {
  constructor(public status: number, public code: string, message?: string) { super(message ?? code); }
}

type Handler<C> = (req: Request, ctx: C & { user: SessionUser }) => Promise<Response | unknown>;
type PublicHandler<C> = (req: Request, ctx: C & { user: SessionUser | null }) => Promise<Response | unknown>;

function toResponse(out: unknown) {
  if (out instanceof Response) return out;
  return NextResponse.json(out ?? { ok: true });
}

function onError(err: unknown) {
  if (err instanceof HttpError) return NextResponse.json({ error: err.code, message: err.message }, { status: err.status });
  console.error(err);
  return NextResponse.json({ error: 'INTERNAL' }, { status: 500 });
}

/** Route handler that requires a signed-in user. */
export function authed<C = object>(fn: Handler<C>) {
  return async (req: Request, ctx: C) => {
    try {
      const user = await getUser();
      if (!user) throw new HttpError(401, 'AUTH_REQUIRED');
      return toResponse(await fn(req, { ...ctx, user }));
    } catch (e) { return onError(e); }
  };
}

/** Route handler open to everyone; user is null when signed out. */
export function open<C = object>(fn: PublicHandler<C>) {
  return async (req: Request, ctx: C) => {
    try {
      return toResponse(await fn(req, { ...ctx, user: await getUser() }));
    } catch (e) { return onError(e); }
  };
}

export async function body<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let json: unknown;
  try { json = await req.json(); } catch { throw new HttpError(400, 'BAD_JSON'); }
  const r = schema.safeParse(json);
  if (!r.success) throw new HttpError(400, 'INVALID', r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
  return r.data;
}
