import { DocumentsView, pageTitle } from '@/components/views/dashboard';

export const metadata = pageTitle('it', 'documents');

export default function Page() {
  return <DocumentsView locale="it" />;
}
