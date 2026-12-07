import { PageTransition } from '@/components/motion/PageTransition';
import { Documents, type DocItem } from '@/components/app/Documents';
import { requireUser } from '@/lib/auth/session';
import { listResumeItems } from '@/lib/resume/repo';
import { listApplications } from '@/lib/applications/repo';
import { me } from '@/lib/profile/repo';

export const metadata = { title: 'Documenti' };

export default async function AreaPersonalePage() {
  const user = await requireUser('/area-personale');
  const [items, apps, profile] = await Promise.all([listResumeItems(user.id), listApplications(user.id), me(user.id)]);
  const active = apps.filter((a) => a.status !== 'rejected').length;
  const docs: DocItem[] = items.map((r) => ({
    id: r.id, title: r.title, kind: r.kind, updatedAt: new Date(r.updatedAt).toISOString(), jobTitle: r.jobTitle, jobCompany: r.jobCompany,
    matchScore: r.matchScore, unlocked: r.unlocked, data: r.data, design: r.design,
  }));
  return (
    <PageTransition>
      <Documents firstName={profile.firstName} items={docs} applications={active} />
    </PageTransition>
  );
}
