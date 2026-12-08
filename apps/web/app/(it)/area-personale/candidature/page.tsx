import { ApplicationsView, pageTitle } from '@/components/views/dashboard';

export const metadata = pageTitle('it', 'applications');

export default function Page() {
  return <ApplicationsView locale="it" />;
}
