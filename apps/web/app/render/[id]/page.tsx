import { notFound } from 'next/navigation';
import { readTicket } from '@/lib/pdf/token';
import { getResume } from '@/lib/resume/repo';
import { DOC_FONTS_HREF, SATOSHI_HREF } from '@/templates/tokens';
import { PrintView } from './PrintView';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

/* Print target for headless Chromium. Authorised by a 60-second signed
   ticket from /api/pdf, never by cookies. */
export default async function RenderPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }>;
}) {
  const { id } = await params;
  const { t } = await searchParams;
  const ticket = readTicket(t);
  if (!ticket || ticket.rid !== id) notFound();
  const resume = await getResume(ticket.uid, id);
  if (!resume) notFound();
  return (
    <>
      <link rel="stylesheet" href={SATOSHI_HREF} precedence="default" />
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      <style>{`@page { size: A4; margin: 0 } html, body { margin: 0; background: #fff; }`}</style>
      <PrintView data={resume.data} design={resume.design} watermark={ticket.wm === 1} />
    </>
  );
}
