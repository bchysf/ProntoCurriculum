import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';
import { onboard } from '@/lib/auth/onboard';
import { safeNext } from '@/lib/auth/next';
import { localeOfPath } from '@/lib/i18n/config';
import { href } from '@/lib/i18n/routes';

/* OAuth (Google) and email-confirmation links land here with ?code=. The
   `next` path decides which site (Italian or English) the user returns to. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const rawNext = searchParams.get('next');
  const locale = localeOfPath(rawNext ?? '/');
  const next = safeNext(rawNext, locale);
  const loginError = `${origin}${href('login', locale)}?${locale === 'en' ? 'error' : 'errore'}=link`;
  if (!code) return NextResponse.redirect(loginError);

  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(loginError);

  const u = data.user;
  const meta = u.user_metadata ?? {};
  const [first = '', ...rest] = String(meta.full_name ?? meta.name ?? '').split(' ');
  const isNew = await onboard(
    { id: u.id, email: u.email ?? '' },
    { firstName: meta.first_name ?? first, lastName: meta.last_name ?? rest.join(' '), locale },
  );
  // A brand-new account lands on CV creation instead of an empty dashboard.
  const target = isNew && next === href('dashboard', locale) ? href('create', locale) : next;
  const res = NextResponse.redirect(`${origin}${target}`);
  if (isNew) res.cookies.delete('pc_ref');
  return res;
}
