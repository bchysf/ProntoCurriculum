import { TemplatesView, templatesMetadata, type TemplatesParams } from '@/components/views/marketing';

export const metadata = templatesMetadata('it');

export default async function Page({ searchParams }: { searchParams: Promise<TemplatesParams> }) {
  return <TemplatesView locale="it" params={await searchParams} />;
}
