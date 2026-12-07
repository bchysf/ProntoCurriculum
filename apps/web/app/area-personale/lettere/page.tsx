import { PageTransition } from '@/components/motion/PageTransition';
import { CoverLetters, type LetterItem, type ResumeOption } from '@/components/app/CoverLetters';
import { requireUser } from '@/lib/auth/session';
import { listCoverLetters } from '@/lib/cover-letters/repo';
import { listResumeItems } from '@/lib/resume/repo';

export const metadata = { title: 'Lettere di presentazione' };

export default async function LetterePage() {
  const user = await requireUser('/area-personale/lettere');
  const [letters, resumes] = await Promise.all([listCoverLetters(user.id), listResumeItems(user.id)]);
  const items: LetterItem[] = letters.map((l) => ({
    id: l.id, company: l.company, role: l.role, updatedAt: new Date(l.updatedAt).toISOString(),
    excerpt: (l.content?.opening || l.content?.body?.[0] || '').slice(0, 220),
  }));
  const options: ResumeOption[] = resumes.map((r) => ({
    id: r.id, title: r.title, kind: r.kind, jobTitle: r.jobTitle, jobCompany: r.jobCompany,
    updatedAt: new Date(r.updatedAt).toISOString(), data: r.data,
  }));
  return (
    <PageTransition>
      <CoverLetters letters={items} resumes={options} />
    </PageTransition>
  );
}
