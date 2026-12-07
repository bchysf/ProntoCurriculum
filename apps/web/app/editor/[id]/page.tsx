import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Editor } from '@/components/editor/Editor';
import { requireUser } from '@/lib/auth/session';
import { getResume } from '@/lib/resume/repo';
import { balance, isUnlocked } from '@/lib/billing/credits';
import { confirmCheckout } from '@/lib/billing/stripe';
import { DOC_FONTS_HREF } from '@/templates/tokens';

export const metadata: Metadata = { title: 'Editor', robots: { index: false } };

export default async function EditorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pagamento?: string; sessione?: string }> }) {
  const [{ id }, { pagamento, sessione }, user] = await Promise.all([params, searchParams, requireUser()]);
  const resume = await getResume(user.id, id);
  if (!resume) notFound();
  if (pagamento === 'ok') await confirmCheckout(user.id, sessione);
  const [unlocked, credits] = await Promise.all([isUnlocked(user.id, id), balance(user.id)]);
  return (
    <>
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      <Editor
        key={resume.id}
        id={resume.id}
        initial={{ title: resume.title, data: resume.data, design: resume.design }}
        unlocked={unlocked}
        credits={credits}
        paid={pagamento === 'ok'}
      />
    </>
  );
}
