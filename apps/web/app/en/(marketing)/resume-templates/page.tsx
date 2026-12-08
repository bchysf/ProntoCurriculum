import { TemplatesView, templatesMetadata, type TemplatesParams } from '@/components/views/marketing';

export const metadata = templatesMetadata('en');

export default async function Page({ searchParams }: { searchParams: Promise<TemplatesParams> }) {
  return <TemplatesView locale="en" params={await searchParams} />;
}
