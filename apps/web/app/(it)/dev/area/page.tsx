import { notFound } from 'next/navigation';
import { AppShell } from '@/components/app/AppShell';
import { Documents, type DocItem } from '@/components/app/Documents';
import { Kanban, type App } from '@/components/app/Kanban';
import { Jobs } from '@/components/app/Jobs';
import { Tailor } from '@/components/app/Tailor';
import { CoverLetters } from '@/components/app/CoverLetters';
import { SAMPLE } from '@/templates/sample';
import { defaultDesign, emptyProfile } from '@/lib/resume/schema';
import { DOC_FONTS_HREF } from '@/templates/tokens';

/* Dashboard with fake data, for UI work without an account. Nothing is saved. */
export default async function DevArea({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound();
  const { vista } = await searchParams;
  const now = Date.now();
  const docs: DocItem[] = [
    { id: 'a', title: 'CV Marketing Manager', kind: 'base', updatedAt: new Date(now - 3e5).toISOString(), jobTitle: null, jobCompany: null, matchScore: null, unlocked: true, data: SAMPLE, design: defaultDesign() },
    { id: 'b', title: 'CV per Lavazza', kind: 'tailored', updatedAt: new Date(now - 9e7).toISOString(), jobTitle: 'Brand Manager', jobCompany: 'Lavazza', matchScore: 87, unlocked: false, data: SAMPLE, design: { ...defaultDesign(), template: 'milano', accent: 'coral' } },
    { id: 'c', title: 'CV in inglese', kind: 'base', updatedAt: new Date(now - 6e8).toISOString(), jobTitle: null, jobCompany: null, matchScore: null, unlocked: false, data: { ...SAMPLE, lang: 'EN' }, design: { ...defaultDesign(), template: 'classico', accent: 'ink', font: 'source-serif' } },
  ];
  const mk = (id: string, company: string, role: string, status: App['status'], position: number, extra: Partial<App> = {}): App =>
    ({ id, company, role, status, position, url: '', location: 'Milano', notes: '', appliedAt: null, resumeId: null, resumeTitle: null, ...extra });
  const apps: App[] = [
    mk('1', 'Barilla', 'Brand Manager', 'wishlist', 0),
    mk('2', 'Lavazza', 'Brand Manager', 'applied', 0, { appliedAt: new Date(now - 2e8).toISOString(), resumeTitle: 'CV per Lavazza', location: 'Torino' }),
    mk('3', 'Esselunga', 'Trade Marketing Specialist', 'applied', 1, { appliedAt: new Date(now - 5e8).toISOString() }),
    mk('4', 'Ferrero', 'Digital Marketing Lead', 'interview', 0, { location: 'Alba' }),
    mk('5', 'Campari', 'Marketing Manager', 'rejected', 0),
  ];
  return (
    <>
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      <AppShell name="Giulia Ferraro" email="giulia@example.com" credits={1}>
        {vista === 'adatta' ? <Tailor resumes={docs.map((d) => ({ id: d.id, title: d.title, kind: d.kind, jobCompany: d.jobCompany, updatedAt: d.updatedAt, data: d.data, design: d.design }))} preselect="a" /> : vista === 'lettere' ? <CoverLetters letters={[{ id: 'l1', company: 'Lavazza', role: 'Brand Manager', updatedAt: new Date(now - 4e7).toISOString(), excerpt: 'Da nove anni costruisco marchi nel food e nel retail: in Lavazza vorrei portare la stessa attenzione ai numeri e alle persone.' }]} resumes={docs.map((d) => ({ id: d.id, title: d.title, kind: d.kind, jobTitle: d.jobTitle, jobCompany: d.jobCompany, updatedAt: d.updatedAt, data: d.data }))} /> : vista === 'lavoro' ? <Jobs initialCountry="us" apiBase="/api/dev/jobs" /> : vista === 'candidature' ? <Kanban initial={apps} resumes={docs} /> : <Documents firstName="Giulia" items={docs} applications={3} profile={emptyProfile()} />}
      </AppShell>
    </>
  );
}
