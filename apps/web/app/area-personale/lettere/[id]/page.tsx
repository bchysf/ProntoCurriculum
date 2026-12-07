import { notFound } from 'next/navigation';
import { PageTransition } from '@/components/motion/PageTransition';
import { LetterEditor, type Sender } from '@/components/app/LetterEditor';
import { requireUser } from '@/lib/auth/session';
import { getCoverLetter } from '@/lib/cover-letters/repo';
import { getResumeItem } from '@/lib/resume/repo';
import { me } from '@/lib/profile/repo';
import { isUuid } from '@/lib/ids';

export const metadata = { title: 'Lettera di presentazione' };

export default async function LetterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/area-personale/lettere/${id}`);
  if (!isUuid(id)) notFound();
  const letter = await getCoverLetter(user.id, id).catch(() => null);
  if (!letter) notFound();

  // Sender details come from the CV the letter was written from; the
  // profile fills in when the CV is gone or was never linked.
  const [resume, profile] = await Promise.all([
    letter.resumeId ? getResumeItem(user.id, letter.resumeId) : Promise.resolve(null),
    me(user.id),
  ]);
  const p = resume?.data.personal;
  const sender: Sender = {
    name: [p?.firstName || profile.firstName, p?.lastName || profile.lastName].filter(Boolean).join(' '),
    title: p?.title || profile.headline || '',
    email: p?.email || profile.email || '',
    phone: p?.phone || profile.phone || '',
    city: p?.city || profile.city || '',
    linkedin: p?.linkedin || profile.linkedin || '',
  };

  return (
    <PageTransition>
      <LetterEditor
        id={letter.id}
        initial={{
          company: letter.company,
          role: letter.role,
          content: {
            recipient: letter.content?.recipient ?? '',
            opening: letter.content?.opening ?? '',
            body: letter.content?.body ?? [],
            closing: letter.content?.closing ?? '',
            signOff: letter.content?.signOff ?? '',
          },
        }}
        createdAt={new Date(letter.createdAt).toISOString()}
        sender={sender}
        resumeTitle={resume?.title ?? null}
      />
    </PageTransition>
  );
}
