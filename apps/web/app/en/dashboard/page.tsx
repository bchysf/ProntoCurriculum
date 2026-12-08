import { DocumentsView, pageTitle } from '@/components/views/dashboard';

export const metadata = pageTitle('en', 'documents');

export default function Page() {
  return <DocumentsView locale="en" />;
}
