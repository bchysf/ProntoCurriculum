import { authed, body } from '@/lib/api';
import { aiUserLimit } from '@/lib/ratelimit';
import { OptimizeSectionRequest, optimizeSection } from '@/lib/ai/features/sections';

export const maxDuration = 90;

export const POST = authed(async (req, { user }) => {
  aiUserLimit(req, user.id);
  return optimizeSection(await body(req, OptimizeSectionRequest), req.signal);
});
