import { SiteHeader } from '@/components/marketing/SiteHeader';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { ReferralCatcher } from '@/components/marketing/ReferralCatcher';
import { getUser } from '@/lib/auth/session';

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  return (
    <>
      <ReferralCatcher />
      <SiteHeader signedIn={Boolean(user)} />
      {children}
      <SiteFooter />
    </>
  );
}
