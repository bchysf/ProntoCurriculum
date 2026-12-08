import { SignupView, signupMetadata, type AuthParams } from '@/components/views/auth';

export const metadata = signupMetadata('en');

export default async function Page({ searchParams }: { searchParams: Promise<AuthParams> }) {
  return <SignupView locale="en" params={await searchParams} />;
}
