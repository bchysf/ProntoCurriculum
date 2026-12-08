import { z } from 'zod';
import { authed, body } from '@/lib/api';
import { idParam, type IdParams } from '@/lib/ids';
import { duplicateResume } from '@/lib/resume/repo';

const Body = z.object({ suffix: z.string().trim().max(20).optional() });

export const POST = authed<IdParams>(async (req, { user, params }) => {
  const { suffix } = await body(req, Body).catch(() => ({ suffix: undefined }));
  return duplicateResume(user.id, await idParam(params), suffix || undefined);
});
