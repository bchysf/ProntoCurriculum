import { AccountView, pageTitle } from '@/components/views/dashboard';

export const metadata = pageTitle('it', 'account');

export default function Page() {
  return <AccountView locale="it" />;
}
