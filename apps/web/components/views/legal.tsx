import type { Metadata } from 'next';
import { PageTransition } from '@/components/motion/PageTransition';
import { LegalPage } from '@/components/marketing/LegalPage';
import { LEGAL } from '@/content/legal';
import { alternates, type Locale } from '@/lib/i18n';

/* Privacy, terms and cookie policy pages of both sites. */

export type LegalKind = 'privacy' | 'terms' | 'cookies';

const TITLES: Record<Locale, Record<LegalKind, string>> = {
  it: { privacy: 'Informativa sulla privacy', terms: 'Termini e condizioni di servizio', cookies: 'Informativa sui cookie' },
  en: { privacy: 'Privacy policy', terms: 'Terms and conditions', cookies: 'Cookie policy' },
};

export const legalMetadata = (locale: Locale, kind: LegalKind): Metadata => ({
  title: TITLES[locale][kind],
  description: LEGAL[locale][kind].description,
  alternates: alternates(kind, locale),
});

export function LegalView({ locale, kind }: { locale: Locale; kind: LegalKind }) {
  return (
    <PageTransition>
      <LegalPage doc={LEGAL[locale][kind]} locale={locale} />
    </PageTransition>
  );
}
