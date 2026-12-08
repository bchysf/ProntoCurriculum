import type { Metadata } from 'next';
import { SmoothScroll } from '@/components/motion/SmoothScroll';
import { LocaleProvider } from '@/lib/i18n/client';
import { type Locale, OG_LOCALE } from '@/lib/i18n/config';
import { ROUTES } from '@/lib/i18n/routes';

/* The <html> document shared by the two root layouts, app/(it) and app/en.
   Each site gets its own <html lang>, so screen readers and search engines
   see the right language from the first byte. */

export const SITE_URL = 'https://www.prontocurriculum.it';

const META: Record<Locale, { title: string; description: string }> = {
  it: {
    title: 'ProntoCurriculum: crea il tuo curriculum in pochi minuti',
    description:
      'Crea un curriculum professionale in italiano, scegli tra modelli moderni e scaricalo in PDF identico all’anteprima. Leggibile dai software di selezione.',
  },
  en: {
    title: 'ProntoCurriculum: build a CV that gets you the interview',
    description:
      'Write a professional CV in English, choose from twelve modern templates and download a PDF that matches the preview exactly. Readable by applicant tracking systems.',
  },
};

export function rootMetadata(locale: Locale): Metadata {
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: META[locale].title, template: '%s | ProntoCurriculum' },
    description: META[locale].description,
    openGraph: { type: 'website', locale: OG_LOCALE[locale], siteName: 'ProntoCurriculum' },
    alternates: { languages: { 'it-IT': ROUTES.home.it, 'en-GB': ROUTES.home.en } },
  };
}

export function RootShell({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return (
    <html lang={locale}>
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700,900&f[]=switzer@400,500,600,700&display=swap"
        />
      </head>
      <body>
        <LocaleProvider locale={locale}>
          <SmoothScroll />
          {children}
        </LocaleProvider>
      </body>
    </html>
  );
}
