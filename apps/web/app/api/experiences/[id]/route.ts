import { authed, body } from '@/lib/api';
import { idParam, type IdParams } from '@/lib/ids';
import { deleteExperience, ExperiencePatchSchema, updateExperience } from '@/lib/experiences/repo';

export const PATCH = authed<IdParams>(async (req, { user, params }) => {
  const id = await idParam(params);
  return updateExperience(user.id, id, await body(req, ExperiencePatchSchema));
});

export const DELETE = authed<IdParams>(async (_req, { user, params }) => deleteExperience(user.id, await idParam(params)));
