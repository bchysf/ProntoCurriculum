import { ResetView, resetMetadata } from '@/components/views/auth';

export const metadata = resetMetadata('en');

export default function Page() {
  return <ResetView locale="en" />;
}
