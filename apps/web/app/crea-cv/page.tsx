import type { Metadata } from 'next';
import { PageTransition } from '@/components/motion/PageTransition';
import { Wizard } from '@/components/onboarding/Wizard';
import { getUser } from '@/lib/auth/session';
import { DOC_FONTS_HREF } from '@/templates/tokens';

export const metadata: Metadata = {
  title: 'Crea il tuo CV',
  description: 'Importa il CV che hai già o parti da zero, scegli il modello e scarica un PDF pronto da inviare.',
};

export default async function CreaCvPage({ searchParams }: { searchParams: Promise<{ modello?: string; colore?: string; riprendi?: string }> }) {
  const [{ modello, colore, riprendi }, user] = await Promise.all([searchParams, getUser()]);
  return (
    <PageTransition>
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      <Wizard signedIn={Boolean(user)} initialTemplate={modello} initialAccent={colore} resume={riprendi === '1'} />
    </PageTransition>
  );
}
