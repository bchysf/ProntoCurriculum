import { ApplicationsView, pageTitle } from '@/components/views/dashboard';

export const metadata = pageTitle('en', 'applications');

export default function Page() {
  return <ApplicationsView locale="en" />;
}
