import { authed, body, HttpError } from '@/lib/api';
import { idParam, type IdParams } from '@/lib/ids';
import { deleteResume, getResumeItem, ResumePatchSchema, updateResume } from '@/lib/resume/repo';

export const GET = authed<IdParams>(async (_req, { user, params }) => {
  const item = await getResumeItem(user.id, await idParam(params));
  if (!item) throw new HttpError(404, 'NOT_FOUND');
  return item;
});

export const PATCH = authed<IdParams>(async (req, { user, params }) => {
  const id = await idParam(params);
  return updateResume(user.id, id, await body(req, ResumePatchSchema));
});

export const DELETE = authed<IdParams>(async (_req, { user, params }) => deleteResume(user.id, await idParam(params)));
