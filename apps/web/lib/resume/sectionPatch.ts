import { newId, type Certification, type ResumeData } from './schema';
import { cleanGroups, flattenSkills } from './normalise';
import type { SectionTarget } from './criteria';

/* What the optimiser proposes for one section, and how it lands in the CV.
   Pure and shared: the server builds patches, the editor previews and applies
   them (one undoable step each, or all together). */

export type SectionPatch =
  | { kind: 'title'; title: string }
  | { kind: 'summary'; summary: string }
  | { kind: 'experience'; id: string; description: string }
  | { kind: 'education'; items: Array<{ id: string; description: string }>; order: string[] }
  | { kind: 'skills'; groups: Array<{ name: string; skills: string[] }> }
  | { kind: 'languages'; items: Array<{ id: string; level: string }> }
  | { kind: 'certifications'; items: Certification[] };

export type SectionResult = { target: SectionTarget; patch: SectionPatch; changed: boolean };

export function applySectionPatch(d: ResumeData, p: SectionPatch): ResumeData {
  switch (p.kind) {
    case 'title':
      return { ...d, personal: { ...d.personal, title: p.title } };
    case 'summary':
      return { ...d, summary: p.summary };
    case 'experience':
      return { ...d, experience: d.experience.map((e) => (e.id === p.id ? { ...e, description: p.description } : e)) };
    case 'education': {
      const desc = new Map(p.items.map((i) => [i.id, i.description]));
      const items = d.education.map((e) => (desc.has(e.id) ? { ...e, description: desc.get(e.id)! } : e));
      const pos = new Map(p.order.map((id, i) => [id, i]));
      return { ...d, education: [...items].sort((a, b) => (pos.get(a.id) ?? 999) - (pos.get(b.id) ?? 999)) };
    }
    case 'skills': {
      const byName = new Map(d.skillGroups.map((g) => [g.name.trim().toLowerCase(), g.id]));
      const skillGroups = cleanGroups(p.groups.map((g) => ({ id: byName.get(g.name.trim().toLowerCase()) ?? newId(), name: g.name, skills: g.skills })));
      return { ...d, skillGroups, skills: flattenSkills(skillGroups) };
    }
    case 'languages': {
      const lv = new Map(p.items.map((i) => [i.id, i.level]));
      return { ...d, languages: d.languages.map((l) => (lv.has(l.id) ? { ...l, level: lv.get(l.id)! } : l)) };
    }
    case 'certifications':
      return { ...d, certifications: p.items };
  }
}

/** Text of a section before/after, for the side-by-side view. */
export function sectionText(d: ResumeData, t: SectionTarget): string {
  switch (t.kind) {
    case 'title': return d.personal.title;
    case 'summary': return d.summary;
    case 'experience': return d.experience.find((e) => e.id === t.id)?.description ?? '';
    case 'education': return d.education.map((e) => [[e.degree, e.institution].filter(Boolean).join(', '), e.description].filter(Boolean).join('\n')).join('\n\n');
    case 'skills': return cleanGroups(d.skillGroups).map((g) => (g.name ? `${g.name}: ` : '') + g.skills.join(', ')).join('\n');
    case 'languages': return d.languages.map((l) => `${l.name} ${l.level}`.trim()).join('\n');
    case 'certifications': return d.certifications.map((c) => [c.name, c.issuer, c.date].filter(Boolean).join(', ')).join('\n');
  }
}
