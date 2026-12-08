import { AccountView, pageTitle } from '@/components/views/dashboard';

export const metadata = pageTitle('en', 'account');

export default function Page() {
  return <AccountView locale="en" />;
}
