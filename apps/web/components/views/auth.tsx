import type { Metadata } from 'next';
import { PageTransition } from '@/components/motion/PageTransition';
import { AuthShell } from '@/components/auth/AuthShell';
import { AuthForm } from '@/components/auth/AuthForm';
import { NewPasswordForm } from '@/components/auth/NewPasswordForm';
import { authPages } from '@/components/auth/messages';
import { safeNext } from '@/lib/auth/next';
import { alternates, type Locale } from '@/lib/i18n';
import { DOC_FONTS_HREF } from '@/templates/tokens';

/* Sign-in, sign-up and new-password pages of both sites. */

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      {children}
    </>
  );
}

export const loginMetadata = (locale: Locale): Metadata => ({
  title: authPages[locale].login.metaTitle,
  robots: { index: false },
  alternates: alternates('login', locale),
});

export const signupMetadata = (locale: Locale): Metadata => ({
  title: authPages[locale].signup.metaTitle,
  description: authPages[locale].signup.description,
  alternates: alternates('signup', locale),
});

export const resetMetadata = (locale: Locale): Metadata => ({
  title: authPages[locale].reset.metaTitle,
  robots: { index: false },
  alternates: alternates('resetPassword', locale),
});

/** ?next= on both sites; the link error is ?errore= on the Italian site and ?error= on the English one (both accepted). */
export type AuthParams = { next?: string; errore?: string; error?: string };

export function LoginView({ locale, params }: { locale: Locale; params: AuthParams }) {
  const c = authPages[locale].login;
  return (
    <PageTransition>
      <AuthShell title={c.title} lead={c.lead} side={c.side}>
        <AuthForm mode="login" next={safeNext(params.next, locale)} error={params.errore ?? params.error} />
      </AuthShell>
    </PageTransition>
  );
}

export function SignupView({ locale, params }: { locale: Locale; params: AuthParams }) {
  const c = authPages[locale].signup;
  return (
    <PageTransition>
      <AuthShell title={c.title} lead={c.lead} side={c.side}>
        <AuthForm mode="signup" next={safeNext(params.next, locale)} />
      </AuthShell>
    </PageTransition>
  );
}

export function ResetView({ locale }: { locale: Locale }) {
  const c = authPages[locale].reset;
  return (
    <PageTransition>
      <AuthShell title={c.title} lead={c.lead} side={c.side}>
        <NewPasswordForm />
      </AuthShell>
    </PageTransition>
  );
}
