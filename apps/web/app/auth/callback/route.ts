import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';
import { onboard } from '@/lib/auth/onboard';

/* OAuth (Google) and email-confirmation links land here with ?code=. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const next = safeNext(searchParams.get('next'));
  if (!code) return NextResponse.redirect(`${origin}/accedi?errore=link`);

  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(`${origin}/accedi?errore=link`);

  const u = data.user;
  const meta = u.user_metadata ?? {};
  const [first = '', ...rest] = String(meta.full_name ?? meta.name ?? '').split(' ');
  const isNew = await onboard(
    { id: u.id, email: u.email ?? '' },
    { firstName: meta.first_name ?? first, lastName: meta.last_name ?? rest.join(' ') },
  );
  const res = NextResponse.redirect(`${origin}${isNew && next === '/area-personale' ? '/crea-cv' : next}`);
  if (isNew) res.cookies.delete('pc_ref');
  return res;
}

function safeNext(n: string | null) {
  return n && n.startsWith('/') && !n.startsWith('//') ? n : '/area-personale';
}
