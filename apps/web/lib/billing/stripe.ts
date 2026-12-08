import 'server-only';
import Stripe from 'stripe';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '@/db';
import { HttpError } from '@/lib/api';
import { isUuid } from '@/lib/ids';
import { href } from '@/lib/i18n/routes';

const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://prontocurriculum.it').replace(/\/$/, '');

let client: Stripe | undefined;
export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new HttpError(503, 'BILLING_UNAVAILABLE', 'Pagamenti non disponibili al momento.');
  client ??= new Stripe(key); // API version: the SDK's pinned default
  return client;
}

export const PACKS = {
  single: { credits: 1, amount: 199, name: { it: '1 CV in PDF e Word', en: '1 CV as PDF and Word' } },
  triple: { credits: 3, amount: 499, name: { it: '3 CV in PDF e Word', en: '3 CVs as PDF and Word' } },
} as const;
const PACK_TEXT = {
  it: 'Download del curriculum senza limiti di modifica, in PDF e Word.',
  en: 'Download your CV as PDF and Word, and edit it as often as you like.',
} as const;
export type Pack = keyof typeof PACKS;

export const CheckoutSchema = z.object({
  pack: z.enum(['single', 'triple']),
  resumeId: z.string().optional(),
  returnTo: z.string().max(300).optional(),
  locale: z.enum(['it', 'en']).optional(),
});

/** Only same-site relative paths: blocks open redirects via returnTo. */
function safePath(p: string | undefined, fallback: string) {
  if (!p || !p.startsWith('/') || p.startsWith('//') || /[\\\s]/.test(p)) return fallback;
  return p.split('?')[0].split('#')[0] || fallback;
}

export async function createCheckout(user: { id: string; email: string }, input: z.infer<typeof CheckoutSchema>) {
  const pack = PACKS[input.pack];
  // Only carry a resume id that the buyer owns.
  let resumeId = '';
  if (isUuid(input.resumeId)) {
    const r = await db.query.resumes.findFirst({
      where: and(eq(schema.resumes.id, input.resumeId), eq(schema.resumes.userId, user.id)),
      columns: { id: true },
    });
    if (r) resumeId = r.id;
  }
  const locale = input.locale ?? 'it';
  const back = `${SITE()}${safePath(input.returnTo, href('dashboard', locale))}`;
  const metadata = { userId: user.id, credits: String(pack.credits), resumeId };
  const session = await stripe().checkout.sessions.create({
    mode: 'payment',
    locale,
    client_reference_id: user.id,
    customer_email: user.email || undefined,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: 'eur',
        unit_amount: pack.amount,
        product_data: { name: pack.name[locale], description: PACK_TEXT[locale] },
      },
    }],
    metadata,
    payment_intent_data: { metadata },
    success_url: `${back}?pagamento=ok&sessione={CHECKOUT_SESSION_ID}`,
    cancel_url: `${back}?pagamento=annullato`,
  });
  if (!session.url) throw new HttpError(502, 'CHECKOUT_FAILED', 'Impossibile avviare il pagamento. Riprova.');
  return { url: session.url };
}

/** Credits a paid Checkout Session. Idempotent: the ledger's unique
 *  (reason, ref) index turns replays into no-ops. */
async function creditSession(session: Stripe.Checkout.Session) {
  if (session.mode !== 'payment' || session.payment_status !== 'paid') return;
  const userId = session.metadata?.userId || session.client_reference_id || '';
  const credits = Number(session.metadata?.credits);
  if (!isUuid(userId) || !Number.isInteger(credits) || credits < 1 || credits > 10) {
    console.error('[stripe] session without usable metadata', session.id);
    return;
  }
  const exists = await db.query.profiles.findFirst({ where: eq(schema.profiles.id, userId), columns: { id: true } });
  if (!exists) {
    console.error('[stripe] paid session for unknown/deleted user', session.id);
    return;
  }
  await db.insert(schema.creditsLedger)
    .values({ userId, delta: credits, reason: 'purchase', ref: session.id })
    .onConflictDoNothing();
}

/** Safety net for the success redirect: the buyer may land back before the
 *  webhook (or, locally, with no webhook at all). Asks Stripe for the session
 *  and credits it only if it is paid and belongs to this user. Shares the
 *  webhook's (reason, ref) key, so the two can never double-credit. */
export async function confirmCheckout(userId: string, sessionId: string | undefined) {
  if (!sessionId || !/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(sessionId)) return;
  try {
    const session = await stripe().checkout.sessions.retrieve(sessionId);
    const owner = session.metadata?.userId || session.client_reference_id;
    if (owner !== userId) return;
    await creditSession(session);
  } catch (err) {
    console.error('[stripe] confirm on return failed', err);
  }
}

/** Verifies the signature on the raw body and applies the event.
 *  Returns the HTTP status for Stripe. */
export async function handleWebhook(raw: string, signature: string | null): Promise<{ status: number; body: unknown }> {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return { status: 500, body: { error: 'WEBHOOK_NOT_CONFIGURED' } };
  if (!signature) return { status: 400, body: { error: 'MISSING_SIGNATURE' } };
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(raw, signature, secret);
  } catch {
    return { status: 400, body: { error: 'INVALID_SIGNATURE' } };
  }
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      await creditSession(event.data.object);
      break;
    default:
      break;
  }
  return { status: 200, body: { received: true } };
}
