import { authed, body } from '@/lib/api';
import { idParam, type IdParams } from '@/lib/ids';
import { CoverLetterPatchSchema, deleteCoverLetter, getCoverLetter, updateCoverLetter } from '@/lib/cover-letters/repo';

export const GET = authed<IdParams>(async (_req, { user, params }) => getCoverLetter(user.id, await idParam(params)));

export const PATCH = authed<IdParams>(async (req, { user, params }) => {
  const id = await idParam(params);
  return updateCoverLetter(user.id, id, await body(req, CoverLetterPatchSchema));
});

export const DELETE = authed<IdParams>(async (_req, { user, params }) => deleteCoverLetter(user.id, await idParam(params)));
