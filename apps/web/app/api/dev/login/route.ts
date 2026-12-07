import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';
import { onboard } from '@/lib/auth/onboard';
import { safeNext } from '@/lib/auth/next';

/* Development only: signs in the local end-to-end test account whose
   credentials live in .env.local (TEST_USER_EMAIL / TEST_USER_PASSWORD), so
   automated checks never handle the password. Refuses outside localhost dev. */
export async function GET(request: NextRequest) {
  const host = request.nextUrl.hostname;
  const email = process.env.TEST_USER_EMAIL;
  const password = process.env.TEST_USER_PASSWORD;
  if (process.env.NODE_ENV !== 'development' || !['localhost', '127.0.0.1'].includes(host) || !email || !password) {
    return new NextResponse('Not found', { status: 404 });
  }
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return NextResponse.json({ error: 'LOGIN_FAILED' }, { status: 500 });
  await onboard({ id: data.user.id, email: data.user.email ?? '' }, { firstName: 'Test', lastName: 'Ferraro' });
  return NextResponse.redirect(new URL(safeNext(request.nextUrl.searchParams.get('next')), request.url));
}
