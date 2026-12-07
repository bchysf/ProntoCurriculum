import { authed, body } from '@/lib/api';
import { onboard } from '@/lib/auth/onboard';
import { CheckoutSchema, createCheckout } from '@/lib/billing/stripe';

export const runtime = 'nodejs';

export const POST = authed(async (req, { user }) => {
  const input = await body(req, CheckoutSchema);
  await onboard(user); // the webhook credits app.profiles(id)
  return createCheckout(user, input);
});
