import { LettersView, pageTitle } from '@/components/views/dashboard';

export const metadata = pageTitle('en', 'letters');

export default function Page() {
  return <LettersView locale="en" />;
}
