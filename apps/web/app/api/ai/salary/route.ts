import { body, open } from '@/lib/api';
import { aiRateLimit } from '@/lib/ratelimit';
import { SalaryRequest, estimateSalary } from '@/lib/ai/features/salary';

export const maxDuration = 30;

export const POST = open(async (req) => {
  aiRateLimit(req);
  return estimateSalary(await body(req, SalaryRequest), req.signal);
});
