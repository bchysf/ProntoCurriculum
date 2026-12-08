import { ResetView, resetMetadata } from '@/components/views/auth';

export const metadata = resetMetadata('it');

export default function Page() {
  return <ResetView locale="it" />;
}
