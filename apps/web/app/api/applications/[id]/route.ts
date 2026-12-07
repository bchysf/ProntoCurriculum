import { authed, body } from '@/lib/api';
import { idParam, type IdParams } from '@/lib/ids';
import { ApplicationPatchSchema, deleteApplication, updateApplication } from '@/lib/applications/repo';

export const PATCH = authed<IdParams>(async (req, { user, params }) => {
  const id = await idParam(params);
  return updateApplication(user.id, id, await body(req, ApplicationPatchSchema));
});

export const DELETE = authed<IdParams>(async (_req, { user, params }) => deleteApplication(user.id, await idParam(params)));
