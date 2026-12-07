import { authed, body } from '@/lib/api';
import { reorderApplications, ReorderSchema } from '@/lib/applications/repo';

export const POST = authed(async (req, { user }) => {
  const { status, ids } = await body(req, ReorderSchema);
  return reorderApplications(user.id, status, ids);
});
