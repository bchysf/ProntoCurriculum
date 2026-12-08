import {
  ContactList, Photo, fullName, initials, orderedBlocks, privacyBlock, contacts,
  type Ctx, type TemplateDef, type Block,
} from './engine';
import type { SectionKey } from '@/lib/resume/schema';

/* Twelve layouts. Shared blocks, distinct structure: each one differs in
   grid, header, chrome and where sections live, not just in colour. */

const SIDE_SECTIONS: SectionKey[] = ['skills', 'languages', 'certifications'];
const MAIN_SECTIONS: SectionKey[] = ['summary', 'experience', 'education', 'custom'];

function NameBlock({ ctx, tag = 'h1' }: { ctx: Ctx; tag?: 'h1' | 'div' }) {
  const d = ctx.data;
  const Tag = tag;
  return (
    <>
      <Tag className="name">{fullName(d) || ' '}</Tag>
      {d.personal.title && <p className="role">{d.personal.title}</p>}
    </>
  );
}

const showPhoto = (ctx: Ctx) => ctx.design.showPhoto && Boolean(ctx.data.personal.photo);

function sideContactBlock(ctx: Ctx): Block[] {
  if (!contacts(ctx.data).length) return [];
  return [
    { key: 't-contacts', keepWithNext: true, node: <h2 className="sec-title"><span>{ctx.L.contacts}</span></h2> },
    { key: 'contacts', node: <ContactList d={ctx.data} /> },
  ];
}

/* 1. Aurora: modern single column, accent name, photo top-right. */
const aurora: TemplateDef = {
  id: 'aurora', name: 'Aurora', description: 'Moderno e arioso, nome in evidenza e foto facoltativa.',
  layout: 'single', photo: true, ats: 2, defaults: { accent: 'cobalt', font: 'satoshi' },
  className: 't-aurora', pad: [52, 56, 48, 56],
  Header: (ctx) => (
    <header className="head">
      <div className="head-text">
        <NameBlock ctx={ctx} />
        <ContactList d={ctx.data} />
      </div>
      {showPhoto(ctx) && <Photo d={ctx.data} />}
    </header>
  ),
  blocks: (ctx) => ({ main: [...orderedBlocks(ctx, null, { skills: 'chips' }), ...privacyBlock(ctx)] }),
};

/* 2. Classico: serif, centred, no photo, strict ATS. */
const classico: TemplateDef = {
  id: 'classico', name: 'Classico', description: 'Serif, centrato, sobrio. Il più sicuro per i software di selezione.',
  layout: 'single', photo: false, ats: 3, defaults: { accent: 'ink', font: 'source-serif' },
  className: 't-classico', pad: [56, 64, 52, 64],
  Header: (ctx) => (
    <header className="head">
      <NameBlock ctx={ctx} />
      <ContactList d={ctx.data} icons={false} className="contacts inline" />
    </header>
  ),
  blocks: (ctx) => ({ main: [...orderedBlocks(ctx, null, { skills: 'inline' }), ...privacyBlock(ctx)] }),
};

/* 3. Essenziale: plain, left aligned, rule-separated sections. */
const essenziale: TemplateDef = {
  id: 'essenziale', name: 'Essenziale', description: 'Solo testo, gerarchia netta. Ideale per ruoli tecnici e grandi aziende.',
  layout: 'single', photo: false, ats: 3, defaults: { accent: 'ink', font: 'inter' },
  className: 't-essenziale', pad: [52, 60, 48, 60],
  Header: (ctx) => (
    <header className="head">
      <NameBlock ctx={ctx} />
      <ContactList d={ctx.data} icons={false} className="contacts inline" />
    </header>
  ),
  blocks: (ctx) => ({ main: [...orderedBlocks(ctx, null, { skills: 'inline' }), ...privacyBlock(ctx)] }),
};

/* 4. Compatto: dense two-tier header, dates in a right rail. */
const compatto: TemplateDef = {
  id: 'compatto', name: 'Compatto', description: 'Molte esperienze in una pagina, senza sembrare affollato.',
  layout: 'single', photo: false, ats: 3, defaults: { accent: 'teal', font: 'ibm-plex' },
  className: 't-compatto', pad: [40, 44, 36, 44],
  Header: (ctx) => (
    <header className="head">
      <div><NameBlock ctx={ctx} /></div>
      <ContactList d={ctx.data} icons={false} />
    </header>
  ),
  blocks: (ctx) => ({ main: [...orderedBlocks(ctx, null, { skills: 'inline' }), ...privacyBlock(ctx)] }),
};

/* 5. Milano: full-height coloured sidebar on the left with photo. */
const milano: TemplateDef = {
  id: 'milano', name: 'Milano', description: 'Barra laterale colorata con foto, contatti e competenze.',
  layout: 'two-column', photo: true, ats: 2, defaults: { accent: 'cobalt', font: 'satoshi' },
  className: 't-milano', pad: [44, 44, 40, 0], headerIn: 'side',
  side: { width: 236, position: 'left', gap: 40 },
  Chrome: () => <div className="side-bg" />,
  Header: (ctx) => (
    <header className="head">
      {showPhoto(ctx) ? <Photo d={ctx.data} /> : <div className="mono">{initials(ctx.data)}</div>}
      <NameBlock ctx={ctx} />
    </header>
  ),
  blocks: (ctx) => ({
    main: [...orderedBlocks(ctx, MAIN_SECTIONS), ...privacyBlock(ctx)],
    side: [...sideContactBlock(ctx), ...orderedBlocks(ctx, SIDE_SECTIONS, { skills: 'list', languages: 'dots' })],
  }),
};

/* 6. Torino: main column left, tinted rail on the right. */
const torino: TemplateDef = {
  id: 'torino', name: 'Torino', description: 'Due colonne, competenze a destra su fondo tenue.',
  layout: 'two-column', photo: true, ats: 2, defaults: { accent: 'violet', font: 'dm-sans' },
  className: 't-torino', pad: [48, 0, 40, 52],
  side: { width: 214, position: 'right', gap: 36 },
  Chrome: () => <div className="side-bg" />,
  Header: (ctx) => (
    <header className="head">
      {showPhoto(ctx) && <Photo d={ctx.data} />}
      <div><NameBlock ctx={ctx} /></div>
    </header>
  ),
  blocks: (ctx) => ({
    main: [...orderedBlocks(ctx, MAIN_SECTIONS), ...privacyBlock(ctx)],
    side: [...sideContactBlock(ctx), ...orderedBlocks(ctx, SIDE_SECTIONS, { skills: 'chips', languages: 'dots' })],
  }),
};

/* 7. Vetrina: big colour header with round photo, two columns below. */
const vetrina: TemplateDef = {
  id: 'vetrina', name: 'Vetrina', description: 'Intestazione a tutta larghezza con foto: per ruoli a contatto con il pubblico.',
  layout: 'creative', photo: true, ats: 1, defaults: { accent: 'coral', font: 'satoshi' },
  className: 't-vetrina', pad: [44, 48, 40, 48], padTopFirst: 0,
  side: { width: 200, position: 'right', gap: 36 },
  Header: (ctx) => (
    <header className="head">
      {showPhoto(ctx) && <Photo d={ctx.data} />}
      <div className="head-text">
        <NameBlock ctx={ctx} />
        <ContactList d={ctx.data} className="contacts inline" />
      </div>
    </header>
  ),
  blocks: (ctx) => ({
    main: [...orderedBlocks(ctx, MAIN_SECTIONS), ...privacyBlock(ctx)],
    side: orderedBlocks(ctx, SIDE_SECTIONS, { skills: 'chips', languages: 'dots' }),
  }),
};

/* 8. Percorso: vertical timeline for the career. */
const percorso: TemplateDef = {
  id: 'percorso', name: 'Percorso', description: 'Una linea del tempo che racconta la tua carriera.',
  layout: 'creative', photo: true, ats: 2, defaults: { accent: 'teal', font: 'dm-sans' },
  className: 't-percorso', pad: [52, 56, 48, 56],
  Header: (ctx) => (
    <header className="head">
      {showPhoto(ctx) && <Photo d={ctx.data} />}
      <div className="head-text">
        <NameBlock ctx={ctx} />
        <ContactList d={ctx.data} className="contacts inline" />
      </div>
    </header>
  ),
  blocks: (ctx) => ({ main: [...orderedBlocks(ctx, null, { skills: 'chips', languages: 'dots' }), ...privacyBlock(ctx)] }),
};

/* 9. Fascia: bold accent band and pill section titles. */
const fascia: TemplateDef = {
  id: 'fascia', name: 'Fascia', description: 'Una banda di colore decisa e titoli a pillola. Per farsi notare.',
  layout: 'creative', photo: true, ats: 1, defaults: { accent: 'saffron', font: 'satoshi' },
  className: 't-fascia', pad: [48, 52, 44, 52], padTopFirst: 0,
  Chrome: ({ page }) => (page > 0 ? <div className="band-thin" /> : null),
  Header: (ctx) => (
    <header className="head">
      <div className="head-text">
        <NameBlock ctx={ctx} />
        <ContactList d={ctx.data} className="contacts inline" />
      </div>
      {showPhoto(ctx) && <Photo d={ctx.data} />}
    </header>
  ),
  blocks: (ctx) => ({ main: [...orderedBlocks(ctx, null, { skills: 'chips', languages: 'dots' }), ...privacyBlock(ctx)] }),
};

/* 10. Monogramma: elegant serif, initials badge, dates in a left gutter. */
const monogramma: TemplateDef = {
  id: 'monogramma', name: 'Monogramma', description: 'Elegante, con iniziali e date nel margine. Per profili senior.',
  layout: 'single', photo: false, ats: 2, defaults: { accent: 'burgundy', font: 'lora' },
  className: 't-monogramma', pad: [56, 60, 52, 60],
  Header: (ctx) => (
    <header className="head">
      <div className="mono">{initials(ctx.data)}</div>
      <div>
        <NameBlock ctx={ctx} />
        <ContactList d={ctx.data} icons={false} className="contacts inline" />
      </div>
    </header>
  ),
  blocks: (ctx) => ({ main: [...orderedBlocks(ctx, null, { skills: 'inline' }), ...privacyBlock(ctx)] }),
};

/* 11. Europass: label column on the left, EU structure. */
function euroHeader(ctx: Ctx) {
  const p = ctx.data.personal;
  // Europass has fields for birth date and nationality; they show when filled.
  const rows: [string, string][] = [
    [ctx.L.city, p.city], [ctx.L.phone, p.phone], [ctx.L.email, p.email], [ctx.L.linkedin, p.linkedin], [ctx.L.website, p.website],
    [ctx.L.birthDate, p.birthDate], [ctx.L.nationality, p.nationality],
  ];
  return (
    <header className="head">
      <div className="eu-top">
        <span className="eu-mark" aria-hidden>
          {Array.from({ length: 12 }, (_, i) => <i key={i} style={{ transform: `rotate(${i * 30}deg) translateY(-11px)` }} />)}
        </span>
        <span className="eu-word">Curriculum vitae</span>
      </div>
      <div className="eu-id">
        <div className="eu-label">{ctx.L.personalInfo}</div>
        <div className="eu-body">
          <div className="eu-name-row">
            <div><NameBlock ctx={ctx} /></div>
            {showPhoto(ctx) && <Photo d={ctx.data} />}
          </div>
          <dl className="eu-rows">
            {rows.filter(([, v]) => v.trim()).map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
          </dl>
        </div>
      </div>
    </header>
  );
}

const europass: TemplateDef = {
  id: 'europass', name: 'Europass', description: 'Il formato europeo, riconosciuto in tutta l’UE.',
  layout: 'europass', photo: true, ats: 3, defaults: { accent: 'cobalt', font: 'inter' },
  className: 't-europass', pad: [40, 48, 44, 48],
  Header: (ctx) => euroHeader(ctx),
  blocks: (ctx) => ({ main: [...orderedBlocks(ctx, null, { euro: true, skills: 'inline' }), ...privacyBlock(ctx)] }),
};

/* 12. Europass PA: public administration variant with self-declaration. */
const europassPa: TemplateDef = {
  id: 'europass-pa', name: 'Europass PA', description: 'Per concorsi pubblici: dati anagrafici e dichiarazione ai sensi del D.P.R. 445/2000.',
  layout: 'europass', photo: true, ats: 3, defaults: { accent: 'ink', font: 'inter' },
  className: 't-europass t-europass-pa', pad: [40, 48, 44, 48],
  Header: (ctx) => euroHeader(ctx),
  blocks: (ctx) => ({
    main: [
      ...orderedBlocks(ctx, null, { euro: true, skills: 'inline' }),
      { key: 'decl', node: <p className="privacy decl">{ctx.L.selfDeclaration}</p> },
      ...privacyBlock(ctx),
      { key: 'sign', node: <div className="sign"><span>{ctx.L.place}, {ctx.L.dateLabel}</span><span>{ctx.L.signature}</span></div> },
    ],
  }),
};

export const TEMPLATES: TemplateDef[] = [
  aurora, milano, vetrina, classico, torino, percorso, essenziale, fascia, compatto, monogramma, europass, europassPa,
];

const BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]));

/** Ids used by the previous version of the site, mapped to the closest new layout. */
export const LEGACY_IDS: Record<string, string> = {
  modern: 'aurora', minimal: 'essenziale', executive: 'milano', europass: 'europass', professionale: 'vetrina',
  classico: 'classico', tecnico: 'torino', compatto: 'compatto', milano: 'monogramma', elegante: 'monogramma',
  nordico: 'percorso', corporate: 'essenziale', europass_pubblico: 'europass-pa',
};

export function getTemplate(id: string): TemplateDef {
  return BY_ID.get(id) ?? BY_ID.get(LEGACY_IDS[id] ?? '') ?? aurora;
}


