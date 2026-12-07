import { PageTransition } from '@/components/motion/PageTransition';
import { Account } from '@/components/app/Account';
import { requireUser } from '@/lib/auth/session';
import { me } from '@/lib/profile/repo';
import { referralStats } from '@/lib/billing/referral';

export const metadata = { title: 'Account' };

export default async function AccountPage() {
  const user = await requireUser('/area-personale/account');
  const [profile, referral] = await Promise.all([me(user.id), referralStats(user.id)]);
  return (
    <PageTransition>
      <Account
        profile={{ email: profile.email, firstName: profile.firstName, lastName: profile.lastName, phone: profile.phone, city: profile.city }}
        credits={profile.credits}
        referral={referral}
      />
    </PageTransition>
  );
}
