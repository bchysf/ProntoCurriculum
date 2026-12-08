import { TailorView, pageTitle } from '@/components/views/dashboard';

export const metadata = pageTitle('it', 'tailor');

export default async function Page({ searchParams }: { searchParams: Promise<{ cv?: string }> }) {
  const { cv } = await searchParams;
  return <TailorView locale="it" cv={cv} />;
}
