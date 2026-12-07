import type { Metadata } from 'next';
import { PageTransition } from '@/components/motion/PageTransition';
import { LegalPage } from '@/components/marketing/LegalPage';
import { cookie } from '@/content/legal';

export const metadata: Metadata = {
  title: 'Informativa sui cookie',
  description: cookie.description,
  alternates: { canonical: '/cookie' },
};

export default function CookiePage() {
  return (
    <PageTransition>
      <LegalPage doc={cookie} />
    </PageTransition>
  );
}
