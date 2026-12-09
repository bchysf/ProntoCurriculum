import { JobsView, pageTitle } from '@/components/views/dashboard';

export const metadata = pageTitle('it', 'jobs');
export const maxDuration = 30;

export default function Page() {
  return <JobsView locale="it" />;
}
