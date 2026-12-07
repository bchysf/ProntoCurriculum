import { notFound } from 'next/navigation';
import { SAMPLE } from '@/templates/sample';
import { defaultDesign } from '@/lib/resume/schema';
import { getTemplate } from '@/templates/registry';
import { DOC_FONTS_HREF, SATOSHI_HREF } from '@/templates/tokens';
import { PrintView } from '../../render/[id]/PrintView';

// Dev only: print view of the sample CV, used to test the PDF pipeline.
export default async function DevPrint({ searchParams }: { searchParams: Promise<{ template?: string }> }) {
  if (process.env.NODE_ENV !== 'development') notFound();
  const t = getTemplate((await searchParams).template ?? 'aurora');
  return (
    <>
      <link rel="stylesheet" href={SATOSHI_HREF} precedence="default" />
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      <style>{`@page { size: A4; margin: 0 } html, body { margin: 0; background: #fff; }`}</style>
      <PrintView data={SAMPLE} design={{ ...defaultDesign(), template: t.id, ...t.defaults }} watermark={false} />
    </>
  );
}
