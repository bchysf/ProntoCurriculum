import { LegalView, legalMetadata } from '@/components/views/legal';

export const metadata = legalMetadata('en', 'privacy');

export default function Page() {
  return <LegalView locale="en" kind="privacy" />;
}
