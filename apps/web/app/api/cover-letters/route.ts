import { authed, body } from '@/lib/api';
import { onboard } from '@/lib/auth/onboard';
import { CoverLetterCreateSchema, createCoverLetter, listCoverLetters } from '@/lib/cover-letters/repo';

export const GET = authed(async (_req, { user }) => ({ coverLetters: await listCoverLetters(user.id) }));

export const POST = authed(async (req, { user }) => {
  const input = await body(req, CoverLetterCreateSchema);
  await onboard(user); // FK target: the profile row must exist
  return createCoverLetter(user.id, input);
});
