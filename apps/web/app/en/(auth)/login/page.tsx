import { LoginView, loginMetadata, type AuthParams } from '@/components/views/auth';

export const metadata = loginMetadata('en');

export default async function Page({ searchParams }: { searchParams: Promise<AuthParams> }) {
  return <LoginView locale="en" params={await searchParams} />;
}
