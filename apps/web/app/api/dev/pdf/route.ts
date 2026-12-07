import { printPdf } from '@/lib/pdf/browser';

export const runtime = 'nodejs';

// Dev only: GET /api/dev/pdf?template=milano returns the sample CV as PDF.
export async function GET(req: Request) {
  if (process.env.NODE_ENV !== 'development') return new Response('Not found', { status: 404 });
  const url = new URL(req.url);
  const pdf = await printPdf(`${url.origin}/dev/print?template=${encodeURIComponent(url.searchParams.get('template') ?? 'aurora')}`);
  return new Response(Buffer.from(pdf), { headers: { 'Content-Type': 'application/pdf' } });
}
