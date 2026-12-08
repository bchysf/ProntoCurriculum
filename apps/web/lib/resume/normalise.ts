import {
  ProfileDataSchema,
  ResumeDataSchema,
  emptyProfile,
  emptyResume,
  newId,
  type ProfileData,
  type ResumeData,
  type SkillGroup,
} from './schema';

/* One place where stored or incoming data becomes the current shape. Runs on
   every read and every write, so old rows, AI output and client patches all
   end up consistent:
   - dates: before the explicit `current` flag existed, an empty end date
     meant "present". Items stored without the flag keep that meaning.
   - skills: skillGroups is the only source of truth; a legacy flat list is
     folded into one unnamed group, and `skills` is re-derived from groups. */

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

function upgradeDated(list: unknown) {
  if (!Array.isArray(list)) return list;
  return list.map((it) => {
    if (!isObj(it) || 'current' in it) return it;
    const to = typeof it.to === 'string' ? it.to.trim() : '';
    const from = typeof it.from === 'string' ? it.from.trim() : '';
    return { ...it, current: !to && Boolean(from) };
  });
}

const key = (s: string) => s.trim().toLowerCase();

/** Groups without blanks or duplicates (a skill appears once, in its first group). */
export function cleanGroups(groups: SkillGroup[]): SkillGroup[] {
  const seen = new Set<string>();
  const out: SkillGroup[] = [];
  for (const g of groups) {
    const skills = g.skills.map((s) => s.trim()).filter((s) => s && !seen.has(key(s)) && (seen.add(key(s)), true));
    if (skills.length || g.name.trim()) out.push({ id: g.id || newId(), name: g.name.trim(), skills });
  }
  return out;
}

export const flattenSkills = (groups: SkillGroup[]) => groups.flatMap((g) => g.skills);

function upgradeSkills(raw: Raw): Raw {
  const groups = Array.isArray(raw.skillGroups) ? raw.skillGroups : [];
  const flat = Array.isArray(raw.skills) ? raw.skills.filter((s): s is string => typeof s === 'string') : [];
  if (!groups.length && flat.length) return { ...raw, skillGroups: [{ id: newId(), name: '', skills: flat }] };
  return raw;
}

function upgrade(raw: unknown): Raw {
  if (!isObj(raw)) return {};
  return upgradeSkills({ ...raw, experience: upgradeDated(raw.experience), education: upgradeDated(raw.education) });
}

/** Any stored or incoming resume → valid current ResumeData. Never throws:
 *  unreadable input becomes an empty CV rather than a broken editor. */
export function normaliseResume(raw: unknown): ResumeData {
  const parsed = ResumeDataSchema.safeParse(upgrade(raw));
  const d = parsed.success ? parsed.data : emptyResume();
  const skillGroups = cleanGroups(d.skillGroups);
  return { ...d, skillGroups, skills: flattenSkills(skillGroups) };
}

export function normaliseProfile(raw: unknown): ProfileData {
  const parsed = ProfileDataSchema.safeParse(upgrade(raw));
  const d = parsed.success ? parsed.data : emptyProfile();
  return { ...d, skillGroups: cleanGroups(d.skillGroups) };
}

/* Size guard for writes. Strings and photos are the only things that can
   grow without bound; everything else is capped by these totals. */
const MAX_DOC_BYTES = 1_200_000;
const MAX_PHOTO_BYTES = 600_000;
const MAX_STRING = 20_000;

export type SizeProblem = 'TOO_LARGE' | 'PHOTO_TOO_LARGE' | 'TEXT_TOO_LONG';

export function sizeProblem(data: { personal: { photo: string } }): SizeProblem | null {
  if (data.personal.photo.length > MAX_PHOTO_BYTES) return 'PHOTO_TOO_LARGE';
  const json = JSON.stringify({ ...data, personal: { ...data.personal, photo: '' } });
  if (json.length > MAX_DOC_BYTES) return 'TOO_LARGE';
  let long = false;
  JSON.parse(json, (_k, v) => {
    if (typeof v === 'string' && v.length > MAX_STRING) long = true;
    return v;
  });
  return long ? 'TEXT_TOO_LONG' : null;
}
