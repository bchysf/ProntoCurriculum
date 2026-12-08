import { ProfileView, pageTitle } from '@/components/views/dashboard';

export const metadata = pageTitle('en', 'profile');

export default function Page() {
  return <ProfileView locale="en" />;
}
