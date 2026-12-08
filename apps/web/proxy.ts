import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/auth/next';
import { localeOfPath } from '@/lib/i18n/config';
import { PRIVATE_PREFIXES, ROUTES, href } from '@/lib/i18n/routes';

/* Refreshes the Supabase session cookie on every request (fixes the old
   1-hour session death) and bounces signed-out visitors away from the
   private areas of both sites. Real authorisation happens again in server
   code. Also hands the pathname to server components (x-pathname), which
   the global 404 uses to pick its language. */

const AUTH_PAGES = new Set<string>([ROUTES.login.it, ROUTES.login.en, ROUTES.signup.it, ROUTES.signup.en]);

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const headers = new Headers(request.headers);
  headers.set('x-pathname', path);
  const next = () => NextResponse.next({ request: { headers } });

  let response = next();
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = next();
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const locale = localeOfPath(path);

  /* When Supabase cannot finish an OAuth round trip (expired or lost state) it
     sends the visitor to the Site URL with ?error_code=…; show the reason on
     the sign-in page instead of a bare home page. */
  const qs = request.nextUrl.searchParams;
  if (qs.has('error_code') && qs.has('error_description')) {
    const url = request.nextUrl.clone();
    url.pathname = href('login', locale);
    url.search = '';
    url.searchParams.set(locale === 'en' ? 'error' : 'errore', 'google');
    return NextResponse.redirect(url);
  }

  if (!signedIn && PRIVATE_PREFIXES.some((p) => path === p || path.startsWith(p + '/'))) {
    const url = request.nextUrl.clone();
    url.pathname = href('login', locale);
    url.search = '';
    url.searchParams.set('next', path + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  if (signedIn && AUTH_PAGES.has(path)) {
    return NextResponse.redirect(new URL(safeNext(request.nextUrl.searchParams.get('next'), locale), request.url));
  }
  return response;
}

export const config = {
  // Skip static assets, the PDF render target (authorised by signed token) and webhooks.
  matcher: ['/((?!_next/static|_next/image|favicon|.*\\.(?:svg|png|jpg|jpeg|webp|avif|ico|woff2?)$|render/|api/webhooks/).*)'],
};
