import { SignupView, signupMetadata, type AuthParams } from '@/components/views/auth';

export const metadata = signupMetadata('it');

export default async function Page({ searchParams }: { searchParams: Promise<AuthParams> }) {
  return <SignupView locale="it" params={await searchParams} />;
}
