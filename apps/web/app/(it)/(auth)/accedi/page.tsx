import { LoginView, loginMetadata, type AuthParams } from '@/components/views/auth';

export const metadata = loginMetadata('it');

export default async function Page({ searchParams }: { searchParams: Promise<AuthParams> }) {
  return <LoginView locale="it" params={await searchParams} />;
}
