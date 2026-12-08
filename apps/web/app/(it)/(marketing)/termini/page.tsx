import { LegalView, legalMetadata } from '@/components/views/legal';

export const metadata = legalMetadata('it', 'terms');

export default function Page() {
  return <LegalView locale="it" kind="terms" />;
}
