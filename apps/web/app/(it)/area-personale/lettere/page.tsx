import { LettersView, pageTitle } from '@/components/views/dashboard';

export const metadata = pageTitle('it', 'letters');

export default function Page() {
  return <LettersView locale="it" />;
}
