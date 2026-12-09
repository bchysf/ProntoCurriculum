import { NextResponse, type NextRequest } from 'next/server';
import { SAMPLE } from '@/templates/sample';
import { candidateFrom } from '@/lib/jobs/match';
import { parseQuery } from '@/lib/jobs/query';
import { ctxOf, runForYou, runFullText, runSearch } from '@/lib/jobs/service';

/* Development only: the job board in the dashboard playground (/dev/area?vista=lavoro),
   matched against the sample CV instead of an account. Refuses outside localhost dev. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  if (process.env.NODE_ENV !== 'development' || !['localhost', '127.0.0.1'].includes(req.nextUrl.hostname)) {
    return new NextResponse('Not found', { status: 404 });
  }
  const { kind } = await params;
  const q = parseQuery(req.url);
  const country = q.country ?? (q.locale === 'en' ? 'us' : 'it');
  const cand = { candidate: candidateFrom(SAMPLE, { country }), country };
  const ctx = ctxOf(req, '127.0.0.1');
  if (kind === 'search') return NextResponse.json(await runSearch(req.url, ctx, cand));
  if (kind === 'for-you') return NextResponse.json(await runForYou(req.url, ctx, cand));
  if (kind === 'full') return NextResponse.json(await runFullText(req.url));
  return new NextResponse('Not found', { status: 404 });
}
