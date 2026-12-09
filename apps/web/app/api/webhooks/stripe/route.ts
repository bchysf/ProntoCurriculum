import { NextResponse } from 'next/server';
import { handleWebhook } from '@/lib/billing/stripe';

export const runtime = 'nodejs';

/* Not behind `authed`: Stripe signs the request instead. The signature is
   computed over the exact bytes, so read the raw text, never req.json().
   The Stripe endpoint sends only checkout.session.completed and
   checkout.session.async_payment_succeeded; STRIPE_WEBHOOK_SECRET is that
   endpoint's signing secret. */
export async function POST(req: Request) {
  try {
    const { status, body } = await handleWebhook(await req.text(), req.headers.get('stripe-signature'));
    return NextResponse.json(body, { status });
  } catch (err) {
    console.error('[stripe] webhook failed', err);
    // 500 makes Stripe retry; crediting is idempotent.
    return NextResponse.json({ error: 'INTERNAL' }, { status: 500 });
  }
}
