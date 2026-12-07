import { PageTransition } from '@/components/motion/PageTransition';
import { Kanban, type App } from '@/components/app/Kanban';
import { requireUser } from '@/lib/auth/session';
import { listApplications } from '@/lib/applications/repo';
import { listResumeItems } from '@/lib/resume/repo';

export const metadata = { title: 'Candidature' };

export default async function CandidaturePage() {
  const user = await requireUser('/area-personale/candidature');
  const [rows, resumes] = await Promise.all([listApplications(user.id), listResumeItems(user.id)]);
  const apps: App[] = rows.map((r) => ({
    id: r.id, company: r.company, role: r.role, url: r.url, location: r.location, status: r.status, position: r.position,
    notes: r.notes, appliedAt: r.appliedAt ? new Date(r.appliedAt).toISOString() : null, resumeId: r.resumeId, resumeTitle: r.resumeTitle,
  }));
  return (
    <PageTransition>
      <Kanban initial={apps} resumes={resumes.map((r) => ({ id: r.id, title: r.title }))} />
    </PageTransition>
  );
}
