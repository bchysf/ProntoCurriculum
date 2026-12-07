import type { Metadata } from 'next';
import { PageTransition } from '@/components/motion/PageTransition';
import { LegalPage } from '@/components/marketing/LegalPage';
import { privacy } from '@/content/legal';

export const metadata: Metadata = {
  title: 'Informativa sulla privacy',
  description: privacy.description,
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <PageTransition>
      <LegalPage doc={privacy} />
    </PageTransition>
  );
}
