import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';
import { href } from '@/lib/i18n/routes';

/* Sign out, then back to the home page of the site the user was on. */
export async function POST(request: NextRequest) {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  const locale = request.nextUrl.searchParams.get('lang') === 'en' ? 'en' : 'it';
  return NextResponse.redirect(new URL(href('home', locale), request.url), { status: 303 });
}
