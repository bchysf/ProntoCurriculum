import { PageTransition } from '@/components/motion/PageTransition';
import { Tailor, type TailorResume } from '@/components/app/Tailor';
import { requireUser } from '@/lib/auth/session';
import { listResumeItems } from '@/lib/resume/repo';

export const metadata = { title: 'Adatta a un annuncio' };

export default async function AdattaPage({ searchParams }: { searchParams: Promise<{ cv?: string }> }) {
  const [{ cv }, user] = await Promise.all([searchParams, requireUser('/area-personale/adatta')]);
  const items = await listResumeItems(user.id);
  const resumes: TailorResume[] = items.map((r) => ({
    id: r.id, title: r.title, kind: r.kind, jobCompany: r.jobCompany, updatedAt: new Date(r.updatedAt).toISOString(), data: r.data, design: r.design,
  }));
  const preselect = resumes.find((r) => r.id === cv)?.id ?? resumes.find((r) => r.kind === 'base')?.id ?? resumes[0]?.id ?? '';
  return (
    <PageTransition>
      <Tailor resumes={resumes} preselect={preselect} />
    </PageTransition>
  );
}
