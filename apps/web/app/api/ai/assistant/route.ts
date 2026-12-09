import { authed, body } from '@/lib/api';
import { aiUserLimit } from '@/lib/ratelimit';
import { AssistantRequest, runAssistant } from '@/lib/ai/features/assistant';
import { me } from '@/lib/profile/repo';

export const maxDuration = 120;

export const POST = authed(async (req, { user }) => {
  aiUserLimit(req, user.id);
  const input = await body(req, AssistantRequest);
  const profile = await me(user.id).then((p) => p.profile).catch(() => null);
  return runAssistant(input, profile, req.signal);
});
