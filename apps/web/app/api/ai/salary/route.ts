import { authed, body } from '@/lib/api';
import { aiUserLimit } from '@/lib/ratelimit';
import { SalaryRequest, estimateSalary } from '@/lib/ai/features/salary';

export const maxDuration = 30;

export const POST = authed(async (req, { user }) => {
  aiUserLimit(req, user.id);
  return estimateSalary(await body(req, SalaryRequest), req.signal);
});
