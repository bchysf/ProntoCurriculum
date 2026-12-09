import { z } from 'zod';
import {
  ACCENTS, CV_LANGS, FONT_PAIRS, LEVELS, SECTION_KEYS, newId,
  type Design, type Education, type Experience, type Level, type ResumeData, type SectionKey,
} from './schema';
import { cleanGroups, flattenSkills } from './normalise';

/* The assistant's edit language. The model answers with a list of operations;
   this module validates and applies them. Pure and shared: the server runs it
   to keep only the operations that apply cleanly, the editor runs it again to
   apply them as one undoable step.

   One flat shape for every operation (strict JSON modes reject unions and
   optional fields): what is done (action), where (section, id), with what
   (fields as key/value strings, list for ordered values). */

export const OP_SECTIONS = [
  'personal', 'title', 'summary', 'experience', 'education', 'skills', 'languages', 'certifications', 'custom', 'design', 'sections', 'target',
] as const;
export type OpSection = (typeof OP_SECTIONS)[number];

export const OpSchema = z.object({
  action: z.enum(['set', 'add', 'remove', 'move']),
  section: z.enum(OP_SECTIONS),
  id: z.string(),
  fields: z.array(z.object({ key: z.string(), value: z.string() })),
  list: z.array(z.string()),
});
export type Op = z.infer<typeof OpSchema>;

export type Doc = { data: ResumeData; design: Design };
/** What an applied operation did, for the change list under the reply. */
export type Applied = { section: OpSection; action: Op['action']; name: string };

const PERSONAL = ['firstName', 'lastName', 'title', 'email', 'phone', 'city', 'linkedin', 'website', 'birthDate', 'nationality'] as const;
const EXP = ['role', 'company', 'city', 'from', 'to', 'current', 'description'] as const;
const EDU = ['degree', 'institution', 'city', 'from', 'to', 'current', 'grade', 'description'] as const;
const CERT = ['name', 'issuer', 'date'] as const;

const fieldMap = (op: Op) => new Map(op.fields.map((f) => [f.key.trim(), f.value]));
const clip = (s: string, n: number) => s.slice(0, n);
const bool = (v: string) => /^(true|yes|1|si|sì)$/i.test(v.trim());

/** Bullets as the CV stores them: one "- " line each. */
function asDescription(v: string): string {
  const lines = v.replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length <= 1 && !/^[-•*]/.test(lines[0] ?? '')) return lines[0] ?? '';
  return lines.map((l) => `- ${l.replace(/^[-•*]\s*/, '')}`).join('\n');
}

function patchItem<T extends object>(item: T, f: Map<string, string>, keys: readonly string[]): T {
  const out = { ...item } as Record<string, unknown>;
  for (const k of keys) {
    if (!f.has(k)) continue;
    const v = f.get(k)!;
    if (k === 'current') out.current = bool(v);
    else if (k === 'description') out.description = clip(asDescription(v), 4000);
    else out[k] = clip(v.trim(), 300);
  }
  if (out.current === true) out.to = '';
  return out as T;
}

const label = (...parts: Array<string | undefined>) => parts.filter((p) => p && p.trim()).join(' · ');

export type ApplyOpts = { templates?: string[] };

/** Applies what it can; returns the new document and what was done. */
export function applyOps(doc: Doc, ops: Op[], opts: ApplyOpts = {}): { doc: Doc; applied: Applied[]; kept: Op[]; translateTo: string | null } {
  let data = doc.data;
  let design = doc.design;
  const applied: Applied[] = [];
  const kept: Op[] = [];
  let translateTo: string | null = null;

  for (const op of ops) {
    const f = fieldMap(op);
    const before = { data, design };
    let name = '';
    switch (op.section) {
      case 'personal': {
        if (op.action !== 'set') break;
        const personal = { ...data.personal };
        for (const k of PERSONAL) if (f.has(k)) personal[k] = clip(f.get(k)!.trim(), 200);
        data = { ...data, personal };
        name = [...f.keys()].filter((k) => (PERSONAL as readonly string[]).includes(k)).join(', ');
        break;
      }
      case 'title': {
        const v = f.get('title') ?? op.fields[0]?.value;
        if (op.action === 'set' && v !== undefined) { data = { ...data, personal: { ...data.personal, title: clip(v.trim(), 120) } }; name = v; }
        break;
      }
      case 'summary': {
        const v = f.get('summary') ?? op.fields[0]?.value;
        if (op.action === 'set' && v !== undefined) data = { ...data, summary: clip(v.trim().replace(/\s*\n+\s*/g, ' '), 2000) };
        break;
      }
      case 'experience':
      case 'education': {
        const kind = op.section;
        const keys = kind === 'experience' ? EXP : EDU;
        const list = data[kind] as Array<Experience | Education>;
        const nameOf = (x: Experience | Education) => ('role' in x ? label(x.role, x.company) : label(x.degree, x.institution));
        if (op.action === 'set') {
          const item = list.find((x) => x.id === op.id);
          if (!item) break;
          data = { ...data, [kind]: list.map((x) => (x.id === op.id ? patchItem(x, f, keys) : x)) };
          name = nameOf(item);
        } else if (op.action === 'add') {
          const blank = kind === 'experience'
            ? { id: newId(), role: '', company: '', city: '', from: '', to: '', current: false, description: '', originId: f.get('originId') ?? '' }
            : { id: newId(), degree: '', institution: '', city: '', from: '', to: '', current: false, grade: '', description: '', originId: f.get('originId') ?? '' };
          const item = patchItem(blank as Experience | Education, f, keys);
          if (!nameOf(item)) break;
          data = { ...data, [kind]: [...list, item] };
          name = nameOf(item);
        } else if (op.action === 'remove') {
          const item = list.find((x) => x.id === op.id);
          if (!item) break;
          data = { ...data, [kind]: list.filter((x) => x.id !== op.id) };
          name = nameOf(item);
        } else if (op.action === 'move') {
          const pos = new Map(op.list.map((id, i) => [id, i]));
          if (!list.some((x) => pos.has(x.id))) break;
          data = { ...data, [kind]: [...list].sort((a, b) => (pos.get(a.id) ?? 999) - (pos.get(b.id) ?? 999)) };
        }
        break;
      }
      case 'skills': {
        let groups = data.skillGroups;
        if (op.action === 'set') {
          const next = op.fields
            .map((x) => ({ name: x.key.trim() === '_' ? '' : x.key.trim(), skills: x.value.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean) }))
            .filter((g) => g.skills.length);
          if (!next.length) break;
          const ids = new Map(groups.map((g) => [g.name.trim().toLowerCase(), g.id]));
          groups = next.map((g) => ({ id: ids.get(g.name.toLowerCase()) ?? newId(), ...g }));
        } else if (op.action === 'add') {
          const add = op.list.map((s) => s.trim()).filter(Boolean);
          if (!add.length) break;
          const target = f.get('group')?.trim().toLowerCase();
          const i = Math.max(0, groups.findIndex((g) => g.name.trim().toLowerCase() === target));
          groups = groups.length ? groups.map((g, j) => (j === i ? { ...g, skills: [...g.skills, ...add] } : g)) : [{ id: newId(), name: '', skills: add }];
          name = add.join(', ');
        } else if (op.action === 'remove') {
          const drop = new Set(op.list.map((s) => s.trim().toLowerCase()));
          if (!drop.size) break;
          groups = groups.map((g) => ({ ...g, skills: g.skills.filter((s) => !drop.has(s.trim().toLowerCase())) }));
          name = op.list.join(', ');
        } else break;
        const skillGroups = cleanGroups(groups);
        data = { ...data, skillGroups, skills: flattenSkills(skillGroups) };
        break;
      }
      case 'languages': {
        if (op.action === 'set' && op.id) {
          data = { ...data, languages: data.languages.map((l) => (l.id === op.id ? { ...l, name: clip(f.get('name') ?? l.name, 60), level: clip(f.get('level') ?? l.level, 60) } : l)) };
        } else if (op.action === 'set') {
          const next = op.fields.filter((x) => x.key.trim()).map((x) => {
            const prev = data.languages.find((l) => l.name.trim().toLowerCase() === x.key.trim().toLowerCase());
            return { id: prev?.id ?? newId(), name: clip(x.key.trim(), 60), level: clip(x.value.trim(), 60) };
          });
          if (!next.length) break;
          data = { ...data, languages: next };
        } else if (op.action === 'add') {
          const n = f.get('name')?.trim();
          if (!n) break;
          data = { ...data, languages: [...data.languages, { id: newId(), name: clip(n, 60), level: clip(f.get('level') ?? '', 60) }] };
          name = n;
        } else if (op.action === 'remove') {
          const drop = new Set([op.id, ...op.list.map((s) => s.toLowerCase())]);
          data = { ...data, languages: data.languages.filter((l) => !drop.has(l.id) && !drop.has(l.name.toLowerCase())) };
        }
        break;
      }
      case 'certifications': {
        if (op.action === 'set') {
          if (!data.certifications.some((c) => c.id === op.id)) break;
          data = { ...data, certifications: data.certifications.map((c) => (c.id === op.id ? patchItem(c, f, CERT) : c)) };
        } else if (op.action === 'add') {
          const c = patchItem({ id: newId(), name: '', issuer: '', date: '' }, f, CERT);
          if (!c.name) break;
          data = { ...data, certifications: [...data.certifications, c] };
          name = c.name;
        } else if (op.action === 'remove') {
          if (!data.certifications.some((c) => c.id === op.id)) break;
          data = { ...data, certifications: data.certifications.filter((c) => c.id !== op.id) };
        }
        break;
      }
      case 'custom': {
        if (op.action === 'add' && !op.id) {
          const title = f.get('title')?.trim();
          if (!title) break;
          data = { ...data, custom: [...data.custom, { id: newId(), title: clip(title, 100), items: [] }] };
          name = title;
        } else if (op.action === 'add') {
          const sec = data.custom.find((c) => c.id === op.id);
          const title = f.get('title')?.trim();
          if (!sec || !title) break;
          const item = { id: newId(), title: clip(title, 150), subtitle: clip(f.get('subtitle') ?? '', 150), date: clip(f.get('date') ?? '', 40), description: clip(asDescription(f.get('description') ?? ''), 1500) };
          data = { ...data, custom: data.custom.map((c) => (c.id === op.id ? { ...c, items: [...c.items, item] } : c)) };
          name = title;
        } else if (op.action === 'set') {
          const sec = data.custom.find((c) => c.id === op.id);
          if (sec) {
            data = { ...data, custom: data.custom.map((c) => (c.id === op.id ? { ...c, title: clip(f.get('title') ?? c.title, 100) } : c)) };
            break;
          }
          // An item inside a custom section.
          data = {
            ...data,
            custom: data.custom.map((c) => ({
              ...c,
              items: c.items.map((i) => (i.id === op.id ? { ...i, ...Object.fromEntries(['title', 'subtitle', 'date'].filter((k) => f.has(k)).map((k) => [k, clip(f.get(k)!, 150)])), ...(f.has('description') ? { description: clip(asDescription(f.get('description')!), 1500) } : {}) } : i)),
            })),
          };
        } else if (op.action === 'remove') {
          data = { ...data, custom: data.custom.filter((c) => c.id !== op.id).map((c) => ({ ...c, items: c.items.filter((i) => i.id !== op.id) })) };
        }
        break;
      }
      case 'design': {
        if (op.action !== 'set') break;
        const next = { ...design };
        const tpl = f.get('template');
        if (tpl && (!opts.templates || opts.templates.includes(tpl))) next.template = tpl;
        const accent = f.get('accent');
        if (accent && (ACCENTS as readonly string[]).includes(accent)) next.accent = accent as Design['accent'];
        const font = f.get('font');
        if (font && (FONT_PAIRS as readonly string[]).includes(font)) next.font = font as Design['font'];
        const density = f.get('density');
        if (density === 'airy' || density === 'normal' || density === 'compact') next.density = density;
        const scale = Number(f.get('fontScale'));
        if (f.has('fontScale') && scale >= 0.8 && scale <= 1.2) next.fontScale = scale;
        if (f.has('showPhoto')) next.showPhoto = bool(f.get('showPhoto')!);
        design = next;
        name = [...f.keys()].join(', ');
        break;
      }
      case 'sections': {
        const valid = op.list.filter((s): s is SectionKey => (SECTION_KEYS as readonly string[]).includes(s));
        if (!valid.length) break;
        if (op.action === 'move') {
          design = { ...design, sectionOrder: [...valid, ...design.sectionOrder.filter((s) => !valid.includes(s))] };
        } else if (op.action === 'remove') {
          design = { ...design, hidden: [...new Set([...design.hidden, ...valid])] };
        } else if (op.action === 'add') {
          design = { ...design, hidden: design.hidden.filter((s) => !valid.includes(s)) };
        }
        name = valid.join(', ');
        break;
      }
      case 'target': {
        if (op.action !== 'set') break;
        const meta = { ...data.meta };
        if (f.has('role')) meta.targetRole = clip(f.get('role')!.trim(), 120);
        const level = f.get('level');
        if (level && (LEVELS as readonly string[]).includes(level)) meta.level = level as Level;
        const country = f.get('country')?.trim().toLowerCase();
        if (country && /^[a-z]{2}$/.test(country)) meta.country = country;
        data = { ...data, meta };
        const tr = f.get('translateTo')?.trim().toUpperCase();
        if (tr && (CV_LANGS as readonly string[]).includes(tr) && tr !== data.lang) translateTo = tr;
        name = meta.targetRole;
        break;
      }
    }
    const changed = before.data !== data || before.design !== design || (op.section === 'target' && translateTo);
    if (changed) {
      applied.push({ section: op.section, action: op.action, name: clip(name, 80) });
      kept.push(op);
    }
  }
  return { doc: { data, design }, applied, kept, translateTo };
}
