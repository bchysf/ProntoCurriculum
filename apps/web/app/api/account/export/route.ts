import { authed } from '@/lib/api';
import { exportAccount } from '@/lib/account/repo';

export const GET = authed(async (_req, { user }) => {
  const data = await exportAccount(user.id);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="prontocurriculum-dati-${day}.json"`,
      'Cache-Control': 'no-store',
    },
  });
});
