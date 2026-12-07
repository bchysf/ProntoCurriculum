import { authed } from '@/lib/api';
import { idParam, type IdParams } from '@/lib/ids';
import { duplicateResume } from '@/lib/resume/repo';

export const POST = authed<IdParams>(async (_req, { user, params }) => duplicateResume(user.id, await idParam(params)));
