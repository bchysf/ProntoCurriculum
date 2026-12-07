import { authed } from '@/lib/api';
import { deleteAccount } from '@/lib/account/repo';
import { supabaseServer } from '@/lib/supabase/server';

export const DELETE = authed(async (_req, { user }) => {
  const res = await deleteAccount(user.id);
  // Drop the now-orphaned session cookies.
  try { await (await supabaseServer()).auth.signOut(); } catch {}
  return res;
});
