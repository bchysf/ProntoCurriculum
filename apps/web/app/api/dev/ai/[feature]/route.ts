import { NextResponse, type NextRequest } from 'next/server';
import { body, HttpError } from '@/lib/api';
import { OptimizeSectionRequest, optimizeSection } from '@/lib/ai/features/sections';
import { AssistantRequest, runAssistant } from '@/lib/ai/features/assistant';

/* Development only: the editor playground (/dev/editor, no account) reaches
   the signed-in AI features through here. Refuses outside localhost dev. */
export const maxDuration = 120;

export async function POST(req: NextRequest, { params }: { params: Promise<{ feature: string }> }) {
  if (process.env.NODE_ENV !== 'development' || !['localhost', '127.0.0.1'].includes(req.nextUrl.hostname)) {
    return new NextResponse('Not found', { status: 404 });
  }
  try {
    const { feature } = await params;
    if (feature === 'optimize-section') return NextResponse.json(await optimizeSection(await body(req, OptimizeSectionRequest), req.signal));
    if (feature === 'assistant') return NextResponse.json(await runAssistant(await body(req, AssistantRequest), null, req.signal));
    return new NextResponse('Not found', { status: 404 });
  } catch (e) {
    if (e instanceof HttpError) return NextResponse.json({ error: e.code, message: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: 'INTERNAL' }, { status: 500 });
  }
}
