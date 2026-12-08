import { LegalView, legalMetadata } from '@/components/views/legal';

export const metadata = legalMetadata('en', 'cookies');

export default function Page() {
  return <LegalView locale="en" kind="cookies" />;
}
