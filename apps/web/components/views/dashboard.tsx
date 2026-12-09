import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageTransition } from '@/components/motion/PageTransition';
import { AppShell } from '@/components/app/AppShell';
import { Documents, type DocItem } from '@/components/app/Documents';
import { Profile } from '@/components/app/Profile';
import { Account } from '@/components/app/Account';
import { Kanban, type App } from '@/components/app/Kanban';
import { Tailor, type TailorResume } from '@/components/app/Tailor';
import { Jobs } from '@/components/app/Jobs';
import { JOB_COUNTRIES, type JobCountry } from '@/lib/jobs/types';
import { CoverLetters, type LetterItem, type ResumeOption } from '@/components/app/CoverLetters';
import { LetterEditor, type Sender } from '@/components/app/LetterEditor';
import { requireUser } from '@/lib/auth/session';
import { onboard } from '@/lib/auth/onboard';
import { me } from '@/lib/profile/repo';
import { listResumeItems, getResumeItem } from '@/lib/resume/repo';
import { listApplications } from '@/lib/applications/repo';
import { listCoverLetters, getCoverLetter } from '@/lib/cover-letters/repo';
import { referralStats } from '@/lib/billing/referral';
import { isUuid } from '@/lib/ids';
import { href, type Locale } from '@/lib/i18n';
import { DOC_FONTS_HREF } from '@/templates/tokens';

/* The signed-in area, once for both sites. Route files in app/(it) and app/en
   only pick the locale. */

const TITLES = {
  it: { area: 'Area personale', documents: 'Documenti', profile: 'Il tuo profilo', account: 'Account', tailor: 'Adatta a un annuncio', jobs: 'Offerte di lavoro', applications: 'Candidature', letters: 'Lettere di presentazione', letter: 'Lettera di presentazione' },
  en: { area: 'Dashboard', documents: 'Documents', profile: 'Your profile', account: 'Account', tailor: 'Tailor to a job', jobs: 'Jobs', applications: 'Applications', letters: 'Cover letters', letter: 'Cover letter' },
} as const;
type Page = keyof (typeof TITLES)['it'];

export const dashboardMetadata = (locale: Locale): Metadata => ({
  title: { default: TITLES[locale].area, template: '%s | ProntoCurriculum' },
  robots: { index: false },
});
export const pageTitle = (locale: Locale, page: Page): Metadata => ({ title: TITLES[locale][page] });

export async function DashboardLayout({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const user = await requireUser(href('dashboard', locale));
  await onboard(user, { locale });
  const profile = await me(user.id);
  const name = [profile.firstName, profile.lastName].filter(Boolean).join(' ');
  return (
    <>
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      <AppShell name={name} email={profile.email} credits={profile.credits}>{children}</AppShell>
    </>
  );
}

export async function DocumentsView({ locale }: { locale: Locale }) {
  const user = await requireUser(href('dashboard', locale));
  const [items, apps, profile] = await Promise.all([listResumeItems(user.id), listApplications(user.id), me(user.id)]);
  const active = apps.filter((a) => a.status !== 'rejected').length;
  const docs: DocItem[] = items.map((r) => ({
    id: r.id, title: r.title, kind: r.kind, updatedAt: new Date(r.updatedAt).toISOString(), jobTitle: r.jobTitle, jobCompany: r.jobCompany,
    matchScore: r.matchScore, unlocked: r.unlocked, data: r.data, design: r.design,
  }));
  return (
    <PageTransition>
      <Documents firstName={profile.firstName} items={docs} applications={active} profile={profile.profile} />
    </PageTransition>
  );
}

export async function ProfileView({ locale }: { locale: Locale }) {
  const user = await requireUser(href('profile', locale));
  const profile = await me(user.id);
  return (
    <PageTransition>
      <Profile initial={profile.profile} updatedAt={new Date(profile.profileUpdatedAt).toISOString()} />
    </PageTransition>
  );
}

export async function AccountView({ locale }: { locale: Locale }) {
  const user = await requireUser(href('account', locale));
  const [profile, referral] = await Promise.all([me(user.id), referralStats(user.id)]);
  return (
    <PageTransition>
      <Account email={profile.email} credits={profile.credits} referral={referral} targetCountry={profile.targetCountry} />
    </PageTransition>
  );
}

export async function TailorView({ locale, cv }: { locale: Locale; cv?: string }) {
  const user = await requireUser(href('tailor', locale));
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

export async function JobsView({ locale }: { locale: Locale }) {
  const user = await requireUser(href('jobs', locale));
  const profile = await me(user.id);
  const c = profile.targetCountry?.toLowerCase();
  const country = ((JOB_COUNTRIES as readonly string[]).includes(c ?? '') ? c : locale === 'en' ? 'us' : 'it') as JobCountry;
  return (
    <PageTransition>
      <Jobs initialCountry={country} />
    </PageTransition>
  );
}

export async function ApplicationsView({ locale }: { locale: Locale }) {
  const user = await requireUser(href('applications', locale));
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

export async function LettersView({ locale }: { locale: Locale }) {
  const user = await requireUser(href('letters', locale));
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

export async function LetterView({ locale, id }: { locale: Locale; id: string }) {
  const user = await requireUser(href('letters', locale, id));
  if (!isUuid(id)) notFound();
  const letter = await getCoverLetter(user.id, id).catch(() => null);
  if (!letter) notFound();
  // Sender details come from the CV the letter was written from; the master
  // profile fills in when the CV is gone or was never linked.
  const [resume, profile] = await Promise.all([
    letter.resumeId ? getResumeItem(user.id, letter.resumeId) : Promise.resolve(null),
    me(user.id),
  ]);
  const p = resume?.data.personal;
  const m = profile.profile.personal;
  const sender: Sender = {
    name: [p?.firstName || profile.firstName, p?.lastName || profile.lastName].filter(Boolean).join(' '),
    title: p?.title || m.title || '',
    email: p?.email || m.email || profile.email || '',
    phone: p?.phone || m.phone || '',
    city: p?.city || m.city || '',
    linkedin: p?.linkedin || m.linkedin || '',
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
        lang={letter.lang}
      />
    </PageTransition>
  );
}
