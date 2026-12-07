import type { Metadata, Viewport } from 'next';
import { SmoothScroll } from '@/components/motion/SmoothScroll';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://prontocurriculum.it'),
  title: { default: 'ProntoCurriculum: crea il tuo curriculum in pochi minuti', template: '%s | ProntoCurriculum' },
  description:
    'Crea un curriculum professionale in italiano, scegli tra modelli moderni e scaricalo in PDF identico all’anteprima. Leggibile dai software di selezione.',
  openGraph: { type: 'website', locale: 'it_IT', siteName: 'ProntoCurriculum' },
};

export const viewport: Viewport = { themeColor: '#ffffff' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700,900&f[]=switzer@400,500,600,700&display=swap"
        />
      </head>
      <body>
        <SmoothScroll />
        {children}
      </body>
    </html>
  );
}
