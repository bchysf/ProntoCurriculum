import { ProfileView, pageTitle } from '@/components/views/dashboard';

export const metadata = pageTitle('it', 'profile');

export default function Page() {
  return <ProfileView locale="it" />;
}
