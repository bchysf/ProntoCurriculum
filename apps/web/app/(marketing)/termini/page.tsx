import type { Metadata } from 'next';
import { PageTransition } from '@/components/motion/PageTransition';
import { LegalPage } from '@/components/marketing/LegalPage';
import { terms } from '@/content/legal';

export const metadata: Metadata = {
  title: 'Termini e condizioni di servizio',
  description: terms.description,
  alternates: { canonical: '/termini' },
};

export default function TerminiPage() {
  return (
    <PageTransition>
      <LegalPage doc={terms} />
    </PageTransition>
  );
}
