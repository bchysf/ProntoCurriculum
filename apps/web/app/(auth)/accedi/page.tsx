import type { Metadata } from 'next';
import { PageTransition } from '@/components/motion/PageTransition';
import { AuthShell } from '@/components/auth/AuthShell';
import { AuthForm } from '@/components/auth/AuthForm';
import { safeNext } from '@/lib/auth/next';

export const metadata: Metadata = { title: 'Accedi', robots: { index: false } };

export default async function AccediPage({ searchParams }: { searchParams: Promise<{ next?: string; errore?: string }> }) {
  const { next, errore } = await searchParams;
  return (
    <PageTransition>
      <AuthShell title="Accedi al tuo spazio." lead="Accedi per ritrovare i tuoi CV, le lettere e le candidature." side="Il tuo CV ti aspetta dove l’hai lasciato.">
        <AuthForm mode="login" next={safeNext(next)} error={errore} />
      </AuthShell>
    </PageTransition>
  );
}
