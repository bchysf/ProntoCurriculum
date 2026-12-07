import { z } from 'zod';
import { authed, body, HttpError } from '@/lib/api';
import { getResume } from '@/lib/resume/repo';
import { unlockResume } from '@/lib/billing/credits';
import { issueTicket } from '@/lib/pdf/token';
import { printPdf } from '@/lib/pdf/browser';
import { fullName } from '@/templates/engine';

export const runtime = 'nodejs';
export const maxDuration = 60;

const Body = z.object({ resumeId: z.string().uuid() });

/* Spends (or reuses) the credit for this resume, then prints the exact
   page the editor shows. The credit check lives here, on the server: the
   old app checked it in the browser and could be bypassed. */
export const POST = authed(async (req, { user }) => {
  const { resumeId } = await body(req, Body);
  const resume = await getResume(user.id, resumeId);
  if (!resume) throw new HttpError(404, 'NOT_FOUND');
  const ok = await unlockResume(user.id, resumeId);
  if (!ok) throw new HttpError(402, 'NEEDS_PAYMENT');

  const origin = process.env.RENDER_ORIGIN ?? new URL(req.url).origin;
  const ticket = issueTicket(resumeId, user.id, false);
  const pdf = await printPdf(`${origin}/render/${resumeId}?t=${encodeURIComponent(ticket)}`);

  const name = (fullName(resume.data) || resume.title || 'curriculum').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
  return new Response(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="CV-${name || 'curriculum'}.pdf"`,
      'Cache-Control': 'no-store',
    },
  });
});
