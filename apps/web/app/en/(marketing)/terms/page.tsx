import { LegalView, legalMetadata } from '@/components/views/legal';

export const metadata = legalMetadata('en', 'terms');

export default function Page() {
  return <LegalView locale="en" kind="terms" />;
}
