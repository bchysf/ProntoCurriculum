import type { Locale } from '@/lib/i18n/config';
import type { TemplateDef } from './engine';

/* Template descriptions in each site language. Names are proper names and
   stay the same everywhere; TemplateDef.description is the Italian text, the
   English one lives here, written for a UK/international reader. */

export const TEMPLATE_DESCRIPTION_EN: Record<string, string> = {
  aurora: 'Modern and airy, with your name up front and an optional photo.',
  classico: 'Serif, centred and understated. The safest choice for applicant tracking systems.',
  essenziale: 'Plain text with a clear hierarchy. Ideal for technical roles and large companies.',
  compatto: 'Room for a long career on one page, without looking crowded.',
  milano: 'A coloured sidebar with your photo, contact details and skills.',
  torino: 'Two columns, with skills on a soft tinted panel to the right.',
  vetrina: 'A full-width header with your photo, for customer-facing roles.',
  percorso: 'A timeline that tells the story of your career.',
  fascia: 'A bold band of colour and pill-shaped headings. Made to stand out.',
  monogramma: 'Elegant, with your initials and dates in the margin. For senior profiles.',
  europass: 'The European format, recognised across the EU.',
  'europass-pa': 'For Italian public-sector applications: personal details and the self-declaration under D.P.R. 445/2000.',
};

/** A template's description in the site language. */
export function templateDescription(t: Pick<TemplateDef, 'id' | 'description'>, locale: Locale): string {
  return locale === 'en' ? (TEMPLATE_DESCRIPTION_EN[t.id] ?? t.description) : t.description;
}
