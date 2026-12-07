import { authed, HttpError } from '@/lib/api';
import { idParam, type IdParams } from '@/lib/ids';
import { getResume } from '@/lib/resume/repo';
import { unlockResume } from '@/lib/billing/credits';
import { docxFilename, generateDocx } from '@/lib/docx/generate';

export const runtime = 'nodejs';

/* Same entitlement as the PDF: spends (or reuses) the resume's credit. */
export const POST = authed<IdParams>(async (_req, { user, params }) => {
  const id = await idParam(params);
  const resume = await getResume(user.id, id);
  if (!resume) throw new HttpError(404, 'NOT_FOUND');
  if (!(await unlockResume(user.id, id))) throw new HttpError(402, 'NEEDS_PAYMENT');

  const buf = await generateDocx(resume.data, resume.design);
  return new Response(new Uint8Array(buf), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${docxFilename(resume.data, resume.title)}"`,
      'Cache-Control': 'no-store',
    },
  });
});
