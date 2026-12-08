import 'server-only';
import { AlignmentType, BorderStyle, Document, Packer, Paragraph, TabStopPosition, TabStopType, TextRun } from 'docx';
import type { Design, ResumeData, SectionKey } from '@/lib/resume/schema';
import { cleanGroups } from '@/lib/resume/normalise';
import { LABELS, levelLabel } from '@/templates/labels';
import { ACCENT_HEX } from '@/templates/tokens';
import { dateRange, fullName, lines, visibleSections } from '@/templates/engine';

/* Word export. Ported from the old api-server docxGenerator, adapted to the
   v4 ResumeData shape. A single-column, ATS-friendly document: it follows the
   resume's section order, hidden sections, language and accent colour, but
   not the visual template (Word users restyle anyway). No watermark: the
   export is paid. */

const INK = '0F172A';
const TEXT = '1E293B';
const MUTED = '475569';
const FAINT = '64748B';
const RULE = 'E2E8F0';

const hex = (c: string) => c.replace('#', '').toUpperCase();

const run = (text: string, o: { bold?: boolean; italics?: boolean; size?: number; color?: string } = {}) =>
  new TextRun({ text, bold: o.bold, italics: o.italics, size: o.size ?? 20, color: o.color ?? TEXT });

export async function generateDocx(data: ResumeData, design: Design): Promise<Buffer> {
  const L = LABELS[data.lang] ?? LABELS.IT;
  const accent = ACCENT_HEX[design.accent] ?? ACCENT_HEX.cobalt;
  const main = hex(accent.main);
  const scale = design.fontScale || 1;
  const sz = (halfPoints: number) => Math.round(halfPoints * scale);
  const out: Paragraph[] = [];
  const p = data.personal;

  // Header: name, title, contacts.
  out.push(new Paragraph({
    spacing: { after: 60 },
    children: [run(fullName(data) || 'Curriculum Vitae', { bold: true, size: sz(48), color: INK })],
  }));
  if (p.title.trim()) {
    out.push(new Paragraph({ spacing: { after: 120 }, children: [run(p.title.trim(), { bold: true, size: sz(26), color: main })] }));
  }
  const contacts = [p.email, p.phone, p.city, p.linkedin, p.website].map((s) => s.trim()).filter(Boolean);
  const personalExtra = [
    p.birthDate.trim() && `${L.birthDate}: ${p.birthDate.trim()}`,
    p.nationality.trim() && `${L.nationality}: ${p.nationality.trim()}`,
  ].filter((s): s is string => Boolean(s));
  const contactLine = [...contacts, ...personalExtra];
  if (contactLine.length) {
    out.push(new Paragraph({
      spacing: { after: 240 },
      border: { bottom: { color: RULE, space: 12, style: BorderStyle.SINGLE, size: 8 } },
      children: contactLine.flatMap((item, i) => [
        run(item, { size: sz(19), color: MUTED }),
        ...(i < contactLine.length - 1 ? [run('  ·  ', { size: sz(19), color: '94A3B8' })] : []),
      ]),
    }));
  }

  const heading = (title: string) => out.push(new Paragraph({
    spacing: { before: 280, after: 120 },
    keepNext: true,
    border: { bottom: { color: main, space: 4, style: BorderStyle.SINGLE, size: 12 } },
    children: [run(title.toUpperCase(), { bold: true, size: sz(22), color: INK })],
  }));

  const entryHead = (title: string, dates: string) => out.push(new Paragraph({
    spacing: { before: 120, after: 40 },
    keepNext: true,
    children: [
      run(title, { bold: true, size: sz(22), color: INK }),
      ...(dates ? [run(`   (${dates})`, { size: sz(19), color: FAINT })] : []),
    ],
  }));

  const meta = (text: string) => {
    if (!text) return;
    out.push(new Paragraph({ spacing: { after: 60 }, keepNext: true, children: [run(text, { italics: true, size: sz(20), color: '334155' })] }));
  };

  const description = (text: string) => {
    for (const l of lines(text)) {
      out.push(new Paragraph({
        ...(l.kind === 'bullet' ? { bullet: { level: 0 } } : {}),
        spacing: { after: 60 },
        children: [run(l.text, { size: sz(20) })],
      }));
    }
  };

  const sections: Record<SectionKey, () => void> = {
    summary: () => {
      if (!data.summary.trim()) return;
      heading(L.profile);
      for (const line of data.summary.split('\n').map((s) => s.trim()).filter(Boolean)) {
        out.push(new Paragraph({ spacing: { after: 100 }, children: [run(line, { size: sz(21) })] }));
      }
    },
    experience: () => {
      const items = data.experience.filter((e) => e.role.trim() || e.company.trim());
      if (!items.length) return;
      heading(L.experience);
      for (const e of items) {
        entryHead(e.role.trim() || e.company.trim(), dateRange(e, L));
        meta([e.role.trim() ? e.company.trim() : '', e.city.trim()].filter(Boolean).join(', '));
        description(e.description);
      }
    },
    education: () => {
      const items = data.education.filter((e) => e.degree.trim() || e.institution.trim());
      if (!items.length) return;
      heading(L.education);
      for (const e of items) {
        entryHead(e.degree.trim() || e.institution.trim(), dateRange(e, L));
        meta([
          e.degree.trim() ? e.institution.trim() : '',
          e.city.trim(),
          e.grade.trim() && `${L.grade}: ${e.grade.trim()}`,
        ].filter(Boolean).join(' · '));
        description(e.description);
      }
    },
    skills: () => {
      // Groups are the only source, as in the templates.
      const groups = cleanGroups(data.skillGroups).filter((g) => g.skills.length);
      if (!groups.length) return;
      heading(L.skills);
      for (const g of groups) {
        out.push(new Paragraph({
          spacing: { after: 80 },
          children: [
            ...(g.name ? [run(`${g.name}: `, { bold: true, size: sz(20), color: INK })] : []),
            run(g.skills.join('  ·  '), { size: sz(20) }),
          ],
        }));
      }
    },
    languages: () => {
      const items = data.languages.filter((l) => l.name.trim());
      if (!items.length) return;
      heading(L.languages);
      out.push(new Paragraph({
        spacing: { after: 120 },
        children: items.flatMap((l, i) => [
          run(l.name.trim(), { bold: true, size: sz(20), color: INK }),
          ...(l.level.trim() ? [run(` (${levelLabel(l.level, L)})`, { size: sz(20), color: MUTED })] : []),
          ...(i < items.length - 1 ? [run('   |   ', { size: sz(20), color: 'CBD5E1' })] : []),
        ]),
      }));
    },
    certifications: () => {
      const items = data.certifications.filter((c) => c.name.trim());
      if (!items.length) return;
      heading(L.certifications);
      for (const c of items) {
        const m = [c.issuer.trim(), c.date.trim()].filter(Boolean).join(' · ');
        out.push(new Paragraph({
          spacing: { after: 60 },
          children: [
            run(c.name.trim(), { bold: true, size: sz(20), color: INK }),
            ...(m ? [run(`  -  ${m}`, { size: sz(19), color: MUTED })] : []),
          ],
        }));
      }
    },
    custom: () => {
      for (const s of data.custom) {
        const items = s.items.filter((i) => i.title.trim() || i.description.trim());
        if (!items.length) continue;
        heading(s.title.trim() || ' ');
        for (const i of items) {
          entryHead(i.title.trim(), i.date.trim());
          meta(i.subtitle.trim());
          description(i.description);
        }
      }
    },
  };

  for (const key of visibleSections(design)) sections[key]?.();

  // Public-sector applications: the self-declaration, as on the Europass PA template.
  const pa = design.template === 'europass-pa';
  if (pa) {
    out.push(new Paragraph({
      spacing: { before: 360, after: 60 },
      children: [run(L.selfDeclaration, { italics: true, size: 17, color: MUTED })],
    }));
  }

  if (data.privacyClause) {
    out.push(new Paragraph({
      spacing: { before: 360, after: 60 },
      border: { top: { color: RULE, space: 12, style: BorderStyle.SINGLE, size: 6 } },
      alignment: AlignmentType.LEFT,
      children: [run(L.privacyClause, { italics: true, size: 16, color: FAINT })],
    }));
  }

  if (pa) {
    out.push(new Paragraph({
      spacing: { before: 480 },
      tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
      children: [run(`${L.place}, ${L.dateLabel}`, { size: 18, color: MUTED }), new TextRun({ text: `\t${L.signature}`, size: 18, color: MUTED })],
    }));
  }

  const doc = new Document({
    creator: 'ProntoCurriculum',
    title: fullName(data) || 'Curriculum Vitae',
    styles: { default: { document: { run: { font: 'Arial', size: 20, color: TEXT } } } },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 } } },
      children: out,
    }],
  });
  return Packer.toBuffer(doc);
}

export function docxFilename(data: ResumeData, title: string) {
  const name = (fullName(data) || title || 'curriculum')
    .normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
  return `CV-${name || 'curriculum'}.docx`;
}
