import { authed, body } from '@/lib/api';
import { onboard } from '@/lib/auth/onboard';
import { createExperience, ExperienceCreateSchema, listExperiences } from '@/lib/experiences/repo';

export const GET = authed(async (_req, { user }) => ({ experiences: await listExperiences(user.id) }));

export const POST = authed(async (req, { user }) => {
  const input = await body(req, ExperienceCreateSchema);
  await onboard(user); // FK target: the profile row must exist
  return createExperience(user.id, input);
});
