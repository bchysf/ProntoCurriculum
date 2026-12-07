import { authed, body } from '@/lib/api';
import { onboard } from '@/lib/auth/onboard';
import { ApplicationCreateSchema, createApplication, listApplications } from '@/lib/applications/repo';

export const GET = authed(async (_req, { user }) => ({ applications: await listApplications(user.id) }));

export const POST = authed(async (req, { user }) => {
  const input = await body(req, ApplicationCreateSchema);
  await onboard(user); // FK target: the profile row must exist
  return createApplication(user.id, input);
});
