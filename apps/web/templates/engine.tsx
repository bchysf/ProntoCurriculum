import type { ReactNode } from 'react';
import type { Design, ResumeData, SectionKey } from '@/lib/resume/schema';
import { cleanGroups } from '@/lib/resume/normalise';
import { levelLabel, type Labels } from './labels';

/* ── Template contract ─────────────────────────────────────────────────────
   A template does not lay out pages itself. It declares:
   - a page-1 header and optional per-page chrome (backgrounds, bands),
   - a flat list of blocks for the main column (and the side column),
   and the Document paginator distributes those blocks over A4 pages by
   measuring them. Blocks are small (a section title, an entry header, one
   bullet), so page breaks land between lines, never through them. */

export type Ctx = { data: ResumeData; design: Design; L: Labels };

export type Block = {
  key: string;
  node: ReactNode;
  /** Never leave this block last on a page (section titles, entry headers). */
  keepWithNext?: boolean;
};

export type TemplateMeta = {
  id: string;
  name: string;
  description: string;
  layout: 'single' | 'two-column' | 'creative' | 'europass';
  photo: boolean;
  /** 3 = strict single column, no graphics in text flow; 1 = designed. */
  ats: 1 | 2 | 3;
  defaults: Pick<Design, 'accent' | 'font'>;
};

export type TemplateDef = TemplateMeta & {
  className: string;
  /** Page padding in px (top, right, bottom, left). */
  pad: [number, number, number, number];
  /** Page-1 top padding when it differs (full-bleed headers). */
  padTopFirst?: number;
  /** Two-column templates: side column width and position. */
  side?: { width: number; position: 'left' | 'right'; gap: number };
  /** Header placement: across the full page width, or inside the main/side column. */
  headerIn?: 'page' | 'main' | 'side';
  Header: (ctx: Ctx) => ReactNode;
  Chrome?: (p: { ctx: Ctx; page: number; pages: number }) => ReactNode;
  blocks: (ctx: Ctx) => { main: Block[]; side?: Block[] };
};

/* ── Text helpers ─────────────────────────────────────────────────────────── */

export type Line = { kind: 'bullet' | 'prose'; text: string };

/** One bullet per line; accepts "- ", "* ", and typographic bullet prefixes. */
export function lines(desc: string): Line[] {
  return desc
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const m = l.match(/^([-*•▪●–]|\d+[.)])\s+(.*)$/);
      return m ? { kind: 'bullet' as const, text: m[2] } : { kind: 'prose' as const, text: l };
    });
}

/** "from – to". "Present" only for items marked current: an empty end date on
 *  a past item shows the start date alone instead of inventing an ongoing job. */
export function dateRange(e: { from: string; to: string; current?: boolean }, L: Labels) {
  const f = e.from.trim();
  const t = e.current ? L.present : e.to.trim();
  if (!f) return t;
  return t ? `${f} – ${t}` : f;
}

export const fullName = (d: ResumeData) => [d.personal.firstName, d.personal.lastName].filter(Boolean).join(' ');
export const initials = (d: ResumeData) =>
  ((d.personal.firstName[0] ?? '') + (d.personal.lastName[0] ?? '')).toUpperCase() || 'CV';

export function visibleSections(design: Design): SectionKey[] {
  return design.sectionOrder.filter((s) => !design.hidden.includes(s));
}

/* ── Icons (inline SVG, no external assets, survive print) ─────────────── */

const ICONS = {
  email: 'M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5zm1.6.2 7.4 5.6 7.4-5.6',
  phone: 'M6.6 3.5h2.7l1.4 4-2 1.3a11 11 0 0 0 6.5 6.5l1.3-2 4 1.4v2.7a1.6 1.6 0 0 1-1.7 1.6A16.5 16.5 0 0 1 5 5.2 1.6 1.6 0 0 1 6.6 3.5z',
  city: 'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  linkedin: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm3 6.5V17m0-9.2v.1M11.5 17v-6.5m0 2.7c0-1.7 1.2-2.9 2.7-2.9s2.3 1 2.3 2.9V17',
  website: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm-9-9h18M12 3c2.5 2.6 3.7 5.6 3.7 9S14.5 18.4 12 21c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z',
} as const;

export type ContactKey = keyof typeof ICONS;

export function Icon({ name }: { name: ContactKey }) {
  return (
    <svg className="ico" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}

export function contacts(d: ResumeData): { key: ContactKey; value: string }[] {
  const p = d.personal;
  const clean = (u: string) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  return ([
    ['email', p.email], ['phone', p.phone], ['city', p.city], ['linkedin', clean(p.linkedin)], ['website', clean(p.website)],
  ] as [ContactKey, string][])
    .filter(([, v]) => v.trim())
    .map(([key, value]) => ({ key, value }));
}

export function ContactList({ d, icons = true, className = 'contacts' }: { d: ResumeData; icons?: boolean; className?: string }) {
  return (
    <ul className={className}>
      {contacts(d).map((c) => (
        <li key={c.key}>{icons && <Icon name={c.key} />}<span>{c.value}</span></li>
      ))}
    </ul>
  );
}

export function Photo({ d, className = 'photo' }: { d: ResumeData; className?: string }) {
  if (!d.personal.photo) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src={d.personal.photo} alt="" />;
}

/* ── Standard block builders ──────────────────────────────────────────────
   Most templates reuse these and differ in CSS, header, chrome and which
   sections live in the side column. */

export type SectionStyle = {
  /** How skills render: chips, comma-separated, or one per line. */
  skills?: 'chips' | 'inline' | 'list' | 'bars';
  /** Languages: plain "Name - Level", or CEFR dots. */
  languages?: 'plain' | 'dots';
  /** Use Europass section names. */
  euro?: boolean;
};

const CEFR: Record<string, number> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
function levelDots(level: string) {
  const l = level.toUpperCase();
  if (/MADRE|NATIV|NATIVE|MUTTER|MATERN/.test(l)) return 6;
  const m = l.match(/[ABC][12]/);
  return m ? CEFR[m[0]] : 0;
}

function title(text: string, key: string): Block {
  return { key: `t-${key}`, keepWithNext: true, node: <h2 className="sec-title"><span>{text}</span></h2> };
}

function entryBlocks(prefix: string, id: string, head: ReactNode, desc: string): Block[] {
  const out: Block[] = [{ key: `${prefix}-${id}-h`, keepWithNext: Boolean(desc.trim()), node: <div className="e-head">{head}</div> }];
  lines(desc).forEach((ln, i) =>
    out.push({
      key: `${prefix}-${id}-${i}`,
      node: ln.kind === 'bullet'
        ? <div className="e-bullet"><span className="dot" aria-hidden />{ln.text}</div>
        : <p className="e-prose">{ln.text}</p>,
    }),
  );
  out[out.length - 1] = { ...out[out.length - 1], node: <div className="e-end">{out[out.length - 1].node}</div> };
  return out;
}

export function sectionBlocks(ctx: Ctx, key: SectionKey, style: SectionStyle = {}): Block[] {
  const { data: d, L } = ctx;
  switch (key) {
    case 'summary':
      if (!d.summary.trim()) return [];
      return [title(L.profile, key), ...lines(d.summary).map((ln, i) => ({ key: `sum-${i}`, node: <p className="summary">{ln.text}</p> }))];

    case 'experience':
      if (!d.experience.length) return [];
      return [
        title(style.euro ? L.experienceEuro : L.experience, key),
        ...d.experience.flatMap((e) =>
          entryBlocks('exp', e.id, (
            <>
              <div className="e-row">
                <h3 className="e-title">{e.role}</h3>
                <span className="e-date">{dateRange(e, L)}</span>
              </div>
              <div className="e-sub">{[e.company, e.city].filter(Boolean).join(' · ')}</div>
            </>
          ), e.description)),
      ];

    case 'education':
      if (!d.education.length) return [];
      return [
        title(style.euro ? L.educationEuro : L.education, key),
        ...d.education.flatMap((e) =>
          entryBlocks('edu', e.id, (
            <>
              <div className="e-row">
                <h3 className="e-title">{e.degree}</h3>
                <span className="e-date">{dateRange(e, L)}</span>
              </div>
              <div className="e-sub">
                {[e.institution, e.city].filter(Boolean).join(' · ')}
                {e.grade && <span className="e-grade"> · {L.grade} {e.grade}</span>}
              </div>
            </>
          ), e.description)),
      ];

    case 'skills': {
      // Groups are the only source (normaliseResume folds legacy flat lists in).
      const groups = cleanGroups(d.skillGroups).filter((g) => g.skills.length);
      if (!groups.length) return [];
      const mode = style.skills ?? 'chips';
      const render = (skills: string[]) =>
        mode === 'inline' ? <p className="skills-inline">{skills.join(' · ')}</p>
        : mode === 'list' ? <ul className="skills-list">{skills.map((s) => <li key={s}>{s}</li>)}</ul>
        : <ul className="chips">{skills.map((s) => <li key={s}>{s}</li>)}</ul>;
      return [
        title(L.skills, key),
        ...groups.map((g) => ({
          key: `sg-${g.id}`,
          node: g.name ? <div className="skill-group"><h4>{g.name}</h4>{render(g.skills)}</div> : <div className="skill-group">{render(g.skills)}</div>,
        })),
      ];
    }

    case 'languages':
      if (!d.languages.length) return [];
      return [
        title(L.languages, key),
        {
          key: 'langs',
          node: (
            <ul className="langs">
              {d.languages.map((l) => (
                <li key={l.id}>
                  <span className="l-name">{l.name}</span>
                  {style.languages === 'dots' && levelDots(l.level) > 0 ? (
                    <span className="l-dots" aria-label={levelLabel(l.level, L)}>
                      {Array.from({ length: 6 }, (_, i) => <i key={i} className={i < levelDots(l.level) ? 'on' : ''} />)}
                    </span>
                  ) : (
                    <span className="l-level">{levelLabel(l.level, L)}</span>
                  )}
                </li>
              ))}
            </ul>
          ),
        },
      ];

    case 'certifications':
      if (!d.certifications.length) return [];
      return [
        title(L.certifications, key),
        ...d.certifications.map((c) => ({
          key: `cert-${c.id}`,
          node: (
            <div className="cert">
              <span className="c-name">{c.name}</span>
              <span className="c-meta">{[c.issuer, c.date].filter(Boolean).join(' · ')}</span>
            </div>
          ),
        })),
      ];

    case 'custom':
      return d.custom.flatMap((s) => [
        title(s.title, `cu-${s.id}`),
        ...s.items.flatMap((it) =>
          entryBlocks('cu', it.id, (
            <>
              <div className="e-row">
                <h3 className="e-title">{it.title}</h3>
                <span className="e-date">{it.date}</span>
              </div>
              {it.subtitle && <div className="e-sub">{it.subtitle}</div>}
            </>
          ), it.description)),
      ]);
  }
}

/** Blocks for the given sections, in the user's order. */
export function orderedBlocks(ctx: Ctx, only: SectionKey[] | null, style?: SectionStyle): Block[] {
  return visibleSections(ctx.design)
    .filter((s) => !only || only.includes(s))
    .flatMap((s) => sectionBlocks(ctx, s, style));
}

export function privacyBlock(ctx: Ctx): Block[] {
  return ctx.data.privacyClause ? [{ key: 'privacy', node: <p className="privacy">{ctx.L.privacyClause}</p> }] : [];
}
