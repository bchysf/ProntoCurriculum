import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Editor } from '@/components/editor/Editor';
import { requireUser } from '@/lib/auth/session';
import { getResume } from '@/lib/resume/repo';
import { getProfile, me } from '@/lib/profile/repo';
import { balance, isUnlocked } from '@/lib/billing/credits';
import { confirmCheckout } from '@/lib/billing/stripe';
import { href, type Locale } from '@/lib/i18n';
import { DOC_FONTS_HREF } from '@/templates/tokens';

export const editorMetadata: Metadata = { title: 'Editor', robots: { index: false } };

export type EditorParams = { pagamento?: string; sessione?: string };

export async function EditorView({ locale, id, params }: { locale: Locale; id: string; params: EditorParams }) {
  const user = await requireUser(href('editor', locale, id));
  const resume = await getResume(user.id, id);
  if (!resume) notFound();
  const paid = params.pagamento === 'ok';
  if (paid) await confirmCheckout(user.id, params.sessione);
  const [unlocked, credits, account] = await Promise.all([
    isUnlocked(user.id, id),
    balance(user.id),
    getProfile(user.id).then((p) => (p ? me(user.id) : null)),
  ]);
  return (
    <>
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      <Editor
        key={resume.id}
        id={resume.id}
        initial={{ title: resume.title, data: resume.data, design: resume.design }}
        updatedAt={resume.updatedAt.toISOString()}
        unlocked={unlocked}
        credits={credits}
        paid={paid}
        profile={account?.profile ?? null}
      />
    </>
  );
}
