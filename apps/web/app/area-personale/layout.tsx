import type { Metadata } from 'next';
import { AppShell } from '@/components/app/AppShell';
import { requireUser } from '@/lib/auth/session';
import { onboard } from '@/lib/auth/onboard';
import { me } from '@/lib/profile/repo';
import { DOC_FONTS_HREF } from '@/templates/tokens';

export const metadata: Metadata = { title: { default: 'Area personale', template: '%s | ProntoCurriculum' }, robots: { index: false } };

export default async function AreaLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser('/area-personale');
  await onboard(user);
  const profile = await me(user.id);
  const name = [profile.firstName, profile.lastName].filter(Boolean).join(' ');
  return (
    <>
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      <AppShell name={name} email={profile.email} credits={profile.credits}>{children}</AppShell>
    </>
  );
}
