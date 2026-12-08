import { LetterView, pageTitle } from '@/components/views/dashboard';

export const metadata = pageTitle('en', 'letter');

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LetterView locale="en" id={id} />;
}
