import { CreateView, createMetadata, type CreateParams } from '@/components/views/create';

export const metadata = createMetadata('en');

export default async function Page({ searchParams }: { searchParams: Promise<CreateParams> }) {
  return <CreateView locale="en" params={await searchParams} />;
}
