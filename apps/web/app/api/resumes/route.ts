import { authed, body } from '@/lib/api';
import { onboard } from '@/lib/auth/onboard';
import { createResume, listResumeItems, ResumeCreateSchema } from '@/lib/resume/repo';

export const GET = authed(async (_req, { user }) => ({ resumes: await listResumeItems(user.id) }));

export const POST = authed(async (req, { user }) => {
  const input = await body(req, ResumeCreateSchema);
  await onboard(user); // FK target: the profile row must exist
  return createResume(user, input);
});
