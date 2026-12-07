import type { Metadata } from 'next';
import { PageTransition } from '@/components/motion/PageTransition';
import { AuthShell } from '@/components/auth/AuthShell';
import { NewPasswordForm } from '@/components/auth/NewPasswordForm';

export const metadata: Metadata = { title: 'Nuova password', robots: { index: false } };

export default function ResetPage() {
  return (
    <PageTransition>
      <AuthShell title="Scegli una nuova password." lead="Almeno 8 caratteri. Dopo il salvataggio entri direttamente nella tua area personale." side="Un attimo e sei di nuovo dentro.">
        <NewPasswordForm />
      </AuthShell>
    </PageTransition>
  );
}
