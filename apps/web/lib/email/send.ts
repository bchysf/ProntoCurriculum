import 'server-only';
import { and, eq, isNull } from 'drizzle-orm';
import { db, schema } from '@/db';
import { layout, button, p, h1 } from './layout';
import { href } from '@/lib/i18n/routes';

const FROM = 'ProntoCurriculum <notifiche@prontocurriculum.it>';
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://prontocurriculum.it';

/** Resend over plain fetch. Without RESEND_API_KEY it logs and succeeds, so
 *  local development and previews never block on email. */
export async function sendEmail(to: string, subject: string, html: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.info(`[email:dev] to=${to} subject="${subject}"`);
    return { ok: true as const };
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [to], subject, html }),
  });
  if (!res.ok) console.error('[email] resend failed', res.status, await res.text());
  return { ok: res.ok };
}

/** Sent once per account: guarded by profiles.welcomed_at. */
export async function sendWelcome(userId: string) {
  const [row] = await db.update(schema.profiles)
    .set({ welcomedAt: new Date() })
    .where(and(eq(schema.profiles.id, userId), isNull(schema.profiles.welcomedAt)))
    .returning({ email: schema.profiles.email, firstName: schema.profiles.firstName, locale: schema.profiles.locale });
  if (!row?.email) return;
  // In the language of the site the account was created on (profiles.locale).
  if (row.locale === 'en') {
    await sendEmail(row.email, 'Your ProntoCurriculum account is ready', layout(`
    ${h1(row.firstName ? `Welcome, ${row.firstName}.` : 'Welcome.')}
    ${p('You have one free PDF export to try everything: the templates, the readability check and tailoring your CV to a job advert.')}
    ${p('The quickest way to start is to upload the CV you already have: we turn it into an editable document in a few seconds.')}
    ${button('Create your CV', `${SITE}${href('create', 'en')}`)}
  `, 'en'));
    return;
  }
  const name = row.firstName || 'ciao';
  await sendEmail(row.email, 'Il tuo account ProntoCurriculum è pronto', layout(`
    ${h1(`Benvenuto, ${name}.`)}
    ${p('Hai un export PDF gratuito per provare tutto: modelli, controllo di leggibilità, adattamento a un annuncio.')}
    ${p('Il modo più rapido per iniziare è caricare il CV che hai già: lo trasformiamo in un documento modificabile in pochi secondi.')}
    ${button('Crea il tuo CV', `${SITE}/crea-cv`)}
  `));
}
