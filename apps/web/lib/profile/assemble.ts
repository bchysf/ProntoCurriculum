import {
  emptyResume,
  newId,
  type CvLang,
  type Education,
  type Experience,
  type ProfileData,
  type ResumeData,
  type ResumeMeta,
} from '@/lib/resume/schema';
import { cleanGroups, flattenSkills } from '@/lib/resume/normalise';

/* The profile is the master record; a CV is a selection from it. These pure
   functions move content in both directions and are shared by the server
   (create without data) and the client (wizard selection, editor sync). */

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const expKey = (e: Pick<Experience, 'role' | 'company'>) => `${norm(e.company)}|${norm(e.role)}`;
const eduKey = (e: Pick<Education, 'degree' | 'institution'>) => `${norm(e.institution)}|${norm(e.degree)}`;

export type Selection = { experience?: string[]; education?: string[] };

/** True when the profile holds enough to start a CV from it. */
export function profileHasContent(p: ProfileData) {
  return Boolean(p.experience.length || p.education.length || p.summary.trim() || p.personal.title.trim());
}

/** A new CV from the profile. Selected items are copied with fresh ids and
 *  remember where they came from (originId), so edits can be offered back. */
export function cvFromProfile(
  p: ProfileData,
  opts: { lang: CvLang; meta?: Partial<ResumeMeta>; selection?: Selection; email?: string },
): ResumeData {
  const base = emptyResume(opts.lang);
  const pick = <T extends { id: string }>(items: T[], ids?: string[]) => (ids ? items.filter((i) => ids.includes(i.id)) : items);
  const skillGroups = cleanGroups(p.skillGroups.map((g) => ({ ...g, id: newId() })));
  return {
    ...base,
    personal: { ...base.personal, ...p.personal, email: p.personal.email || opts.email || '' },
    summary: p.summary,
    experience: pick(p.experience, opts.selection?.experience).map((e) => ({ ...e, id: newId(), originId: e.id })),
    education: pick(p.education, opts.selection?.education).map((e) => ({ ...e, id: newId(), originId: e.id })),
    skillGroups,
    skills: flattenSkills(skillGroups),
    languages: p.languages.map((l) => ({ ...l, id: newId() })),
    certifications: p.certifications.map((c) => ({ ...c, id: newId() })),
    custom: p.custom.map((c) => ({ ...c, id: newId(), items: c.items.map((i) => ({ ...i, id: newId() })) })),
    meta: { ...base.meta, ...opts.meta },
  };
}

/** Everything in `cv` that the profile lacks, added to it. Never overwrites
 *  what the profile already says: the profile is edited on purpose, a CV may
 *  be deliberately tailored. Returns the merged profile and what was added. */
export function mergeIntoProfile(p: ProfileData, cv: Pick<ResumeData, keyof ProfileData>) {
  const added = { experience: 0, education: 0, skills: 0, languages: 0, certifications: 0 };

  const personal = { ...p.personal };
  for (const k of Object.keys(personal) as (keyof typeof personal)[]) {
    if (!personal[k].trim() && cv.personal[k]?.trim()) personal[k] = cv.personal[k];
  }

  const expKeys = new Set(p.experience.map(expKey));
  const experience = [...p.experience];
  for (const e of cv.experience) {
    if (!e.role.trim() && !e.company.trim()) continue;
    if (expKeys.has(expKey(e)) || (e.originId && p.experience.some((x) => x.id === e.originId))) continue;
    experience.push({ ...e, id: newId(), originId: '' });
    expKeys.add(expKey(e));
    added.experience++;
  }

  const eduKeys = new Set(p.education.map(eduKey));
  const education = [...p.education];
  for (const e of cv.education) {
    if (!e.degree.trim() && !e.institution.trim()) continue;
    if (eduKeys.has(eduKey(e)) || (e.originId && p.education.some((x) => x.id === e.originId))) continue;
    education.push({ ...e, id: newId(), originId: '' });
    eduKeys.add(eduKey(e));
    added.education++;
  }

  const known = new Set(flattenSkills(p.skillGroups).map(norm));
  const skillGroups = p.skillGroups.map((g) => ({ ...g, skills: [...g.skills] }));
  for (const g of cv.skillGroups) {
    const fresh = g.skills.filter((s) => s.trim() && !known.has(norm(s)));
    if (!fresh.length) continue;
    fresh.forEach((s) => known.add(norm(s)));
    added.skills += fresh.length;
    const same = skillGroups.find((x) => norm(x.name) === norm(g.name));
    if (same) same.skills.push(...fresh);
    else skillGroups.push({ id: newId(), name: g.name, skills: fresh });
  }

  const langNames = new Set(p.languages.map((l) => norm(l.name)));
  const languages = [...p.languages];
  for (const l of cv.languages) {
    if (!l.name.trim() || langNames.has(norm(l.name))) continue;
    languages.push({ ...l, id: newId() });
    langNames.add(norm(l.name));
    added.languages++;
  }

  const certNames = new Set(p.certifications.map((c) => norm(c.name)));
  const certifications = [...p.certifications];
  for (const c of cv.certifications) {
    if (!c.name.trim() || certNames.has(norm(c.name))) continue;
    certifications.push({ ...c, id: newId() });
    certNames.add(norm(c.name));
    added.certifications++;
  }

  const merged: ProfileData = {
    personal,
    summary: p.summary.trim() ? p.summary : cv.summary,
    experience,
    education,
    skillGroups: cleanGroups(skillGroups),
    languages,
    certifications,
    custom: p.custom.length ? p.custom : cv.custom,
  };
  return { profile: merged, added, total: Object.values(added).reduce((a, b) => a + b, 0) };
}

/** Is this CV item different from the profile item it came from? */
export function differsFromOrigin<T extends { id: string; originId: string }>(item: T, originals: T[], fields: (keyof T)[]) {
  if (!item.originId) return false;
  const o = originals.find((x) => x.id === item.originId);
  if (!o) return false;
  return fields.some((f) => String(item[f] ?? '').trim() !== String(o[f] ?? '').trim());
}

export const EXPERIENCE_FIELDS: (keyof Experience)[] = ['role', 'company', 'city', 'from', 'to', 'current', 'description'];
export const EDUCATION_FIELDS: (keyof Education)[] = ['degree', 'institution', 'city', 'from', 'to', 'current', 'grade', 'description'];

/** Writes a CV item back over its profile original (or appends it). */
export function upsertProfileItem<T extends { id: string; originId: string }>(list: T[], item: T): { list: T[]; id: string } {
  const idx = item.originId ? list.findIndex((x) => x.id === item.originId) : -1;
  if (idx >= 0) {
    const next = [...list];
    next[idx] = { ...item, id: list[idx].id, originId: '' };
    return { list: next, id: list[idx].id };
  }
  const id = newId();
  return { list: [...list, { ...item, id, originId: '' }], id };
}

/** How complete a profile is, 0..1, and the most useful next thing to add. */
export function profileCompleteness(p: ProfileData) {
  const parts: { key: 'name' | 'contacts' | 'title' | 'summary' | 'experience' | 'education' | 'skills' | 'languages'; ok: boolean; weight: number }[] = [
    { key: 'name', ok: Boolean(p.personal.firstName.trim() && p.personal.lastName.trim()), weight: 1 },
    { key: 'contacts', ok: Boolean(p.personal.email.trim() && (p.personal.phone.trim() || p.personal.city.trim())), weight: 1 },
    { key: 'title', ok: Boolean(p.personal.title.trim()), weight: 1 },
    { key: 'experience', ok: p.experience.some((e) => e.description.trim().length > 40), weight: 3 },
    { key: 'education', ok: p.education.length > 0, weight: 1.5 },
    { key: 'skills', ok: flattenSkills(p.skillGroups).length >= 5, weight: 1.5 },
    { key: 'summary', ok: p.summary.trim().length > 60, weight: 1 },
    { key: 'languages', ok: p.languages.length > 0, weight: 1 },
  ];
  const total = parts.reduce((a, x) => a + x.weight, 0);
  const done = parts.filter((x) => x.ok).reduce((a, x) => a + x.weight, 0);
  // Biggest missing piece first.
  const next = [...parts].filter((x) => !x.ok).sort((a, b) => b.weight - a.weight)[0]?.key ?? null;
  return { ratio: done / total, next };
}
