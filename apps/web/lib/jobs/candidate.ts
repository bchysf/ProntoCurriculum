import 'server-only';
import { me } from '@/lib/profile/repo';
import { listResumeItems } from '@/lib/resume/repo';
import { profileHasContent } from '@/lib/profile/assemble';
import type { Locale } from '@/lib/i18n';
import { JOB_COUNTRIES, type JobCountry } from './types';
import { candidateFrom, type Candidate } from './match';

/* The signed-in user as a job candidate: the master profile, or their most
   recent CV while the profile is still empty. The target role of that CV
   (set in the editor or by the assistant) leads the titles. */
export async function loadCandidate(userId: string, locale: Locale, country?: string): Promise<{ candidate: Candidate; country: JobCountry } | null> {
  const [profile, items] = await Promise.all([me(userId), listResumeItems(userId)]);
  const latest = items[0]?.data ?? null;
  const c = (country || profile.targetCountry || latest?.meta.country || defaultCountry(locale)).toLowerCase();
  const jobCountry = ((JOB_COUNTRIES as readonly string[]).includes(c) ? c : locale === 'en' ? 'us' : 'it') as JobCountry;
  const src = profileHasContent(profile.profile) ? profile.profile : latest;
  if (!src) return null;
  const targetRole = latest?.meta.targetRole || '';
  return { candidate: candidateFrom(src, { country: jobCountry, targetRole }), country: jobCountry };
}

export function defaultCountry(locale: Locale): JobCountry {
  return locale === 'en' ? 'us' : 'it';
}
