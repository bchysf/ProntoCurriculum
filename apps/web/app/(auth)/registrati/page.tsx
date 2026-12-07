import type { Metadata } from 'next';
import { PageTransition } from '@/components/motion/PageTransition';
import { AuthShell } from '@/components/auth/AuthShell';
import { AuthForm } from '@/components/auth/AuthForm';
import { safeNext } from '@/lib/auth/next';

export const metadata: Metadata = {
  title: 'Registrati',
  description: 'Crea un account gratuito: tutti i modelli, editor completo e il primo download incluso.',
};

export default async function RegistratiPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <PageTransition>
      <AuthShell title="Crea il tuo account." lead="Gratis, senza carta di credito. Il primo download è incluso." side="Dodici modelli, un solo contenuto. Cambi stile quando vuoi.">
        <AuthForm mode="signup" next={safeNext(next)} />
      </AuthShell>
    </PageTransition>
  );
}
