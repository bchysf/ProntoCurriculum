import { CreateView, createMetadata, type CreateParams } from '@/components/views/create';

export const metadata = createMetadata('it');

export default async function Page({ searchParams }: { searchParams: Promise<CreateParams> }) {
  return <CreateView locale="it" params={await searchParams} />;
}
