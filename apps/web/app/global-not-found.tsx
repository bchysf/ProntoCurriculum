import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { NotFoundView } from '@/components/site/NotFoundView';
import { RootShell } from '@/components/site/RootShell';
import { localeOfPath } from '@/lib/i18n/config';
import './globals.css';

/* Unmatched URLs. With two root layouts there is no single layout to compose
   a 404 from, so this renders its own document, in English under /en. */

export const metadata: Metadata = { title: '404 | ProntoCurriculum', robots: { index: false } };

export default async function GlobalNotFound() {
  const h = await headers();
  const locale = localeOfPath(h.get('x-pathname') ?? '/');
  return (
    <RootShell locale={locale}>
      <NotFoundView locale={locale} />
    </RootShell>
  );
}
