import { defineMessages } from '@/lib/i18n';
import type { FilterId } from './filters';

/* Copy of the marketing site (header, footer, home sections, gallery).
   The English is written for a UK/international reader, not translated
   line by line; facts and prices are the same on both sites. */

type Pair = readonly [string, string];
type PlanCopy = { name: string; price: string; note: string; items: string[] };

export const headerMessages = defineMessages(
  {
    templates: 'Modelli',
    how: 'Come funziona',
    pricing: 'Prezzi',
    homeLabel: 'ProntoCurriculum, pagina iniziale',
    navLabel: 'Principale',
    mobileNavLabel: 'Menu mobile',
    dashboard: 'Area personale',
    login: 'Accedi',
    create: 'Crea il tuo CV',
    openMenu: 'Apri menu',
    closeMenu: 'Chiudi menu',
  },
  {
    templates: 'Templates',
    how: 'How it works',
    pricing: 'Pricing',
    homeLabel: 'ProntoCurriculum, home page',
    navLabel: 'Main',
    mobileNavLabel: 'Mobile menu',
    dashboard: 'Dashboard',
    login: 'Sign in',
    create: 'Create your CV',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
  },
);

/** Anchor of the "how it works" section on the home page. */
export const HOW_ANCHOR = { it: 'come-funziona', en: 'how-it-works' } as const;

type FooterLink = { label: string; to: 'templates' | 'pricing' | 'create' | 'login' | 'privacy' | 'terms' | 'cookies'; filter?: FilterId };

export const footerMessages = defineMessages<{ tagline: string; cols: { title: string; links: FooterLink[] }[]; bottom: string }>(
  {
    tagline: 'Curriculum professionali in italiano, pronti per essere inviati. Fatto a Milano.',
    cols: [
      { title: 'Prodotto', links: [{ label: 'Modelli di CV', to: 'templates' }, { label: 'Prezzi', to: 'pricing' }, { label: 'Crea il tuo CV', to: 'create' }, { label: 'Accedi', to: 'login' }] },
      { title: 'Formati', links: [{ label: 'CV Europass', to: 'templates', filter: 'europass' }, { label: 'CV per concorsi pubblici', to: 'templates', filter: 'europass' }, { label: 'CV senza foto', to: 'templates', filter: 'no-photo' }, { label: 'CV a due colonne', to: 'templates', filter: 'two-column' }] },
      { title: 'Legale', links: [{ label: 'Privacy', to: 'privacy' }, { label: 'Termini', to: 'terms' }, { label: 'Cookie', to: 'cookies' }] },
    ],
    bottom: 'Pagamenti sicuri con Stripe. Nessun abbonamento.',
  },
  {
    tagline: 'Professional CVs in English, ready to send. Made in Milan.',
    cols: [
      { title: 'Product', links: [{ label: 'CV templates', to: 'templates' }, { label: 'Pricing', to: 'pricing' }, { label: 'Create your CV', to: 'create' }, { label: 'Sign in', to: 'login' }] },
      { title: 'Formats', links: [{ label: 'Europass CV', to: 'templates', filter: 'europass' }, { label: 'CV for Italian public-sector jobs', to: 'templates', filter: 'europass' }, { label: 'CV without a photo', to: 'templates', filter: 'no-photo' }, { label: 'Two-column CV', to: 'templates', filter: 'two-column' }] },
      { title: 'Legal', links: [{ label: 'Privacy', to: 'privacy' }, { label: 'Terms', to: 'terms' }, { label: 'Cookies', to: 'cookies' }] },
    ],
    bottom: 'Secure payments with Stripe. No subscription.',
  },
);

export const heroMessages = defineMessages(
  {
    titleA: 'Il curriculum che ti porta',
    titleB: 'al colloquio.',
    lead: 'Scrivi una volta, scegli tra dodici modelli e scarica un PDF identico all’anteprima. In italiano, leggibile dai software di selezione, senza abbonamenti.',
    create: 'Crea il tuo CV',
    templates: 'Vedi i modelli',
    note: 'Gratis fino al download. Puoi partire dal CV che hai già, anche in formato Europass o per la Pubblica Amministrazione.',
    template: 'Modello',
    pdfReady: 'PDF pronto',
    pdfSame: 'identico all’anteprima',
    score: 'Leggibilità',
    scoreSub: 'software di selezione',
  },
  {
    titleA: 'The CV that gets you',
    titleB: 'the interview.',
    lead: 'Write it once, choose from twelve templates and download a PDF that looks exactly like the preview. In English, readable by applicant tracking systems, with no subscription.',
    create: 'Create your CV',
    templates: 'See the templates',
    note: 'Free until you download. You can start from the CV you already have, Europass included.',
    template: 'Template',
    pdfReady: 'PDF ready',
    pdfSame: 'exactly as previewed',
    score: 'Readability',
    scoreSub: 'for applicant tracking',
  },
);

export const storyMessages = defineMessages(
  {
    scenes: [
      { title: 'Scrivi, o parti dal CV che hai già.', body: 'Carica un PDF o un file Word e ritrovi tutto nei campi giusti. Oppure compila da zero: ogni sezione ti dice cosa scrivere e cosa evitare.' },
      { title: 'Scegli il design. Cambialo quando vuoi.', body: 'Dodici modelli, otto colori, sei caratteri. Il contenuto resta lo stesso: passi da un modello all’altro con un clic.' },
      { title: 'Adatta il CV a ogni annuncio.', body: 'Incolla l’offerta di lavoro: vedi quali parole chiave mancano e quali esperienze mettere in primo piano. Senza inventare nulla.' },
      { title: 'Scarica e invia.', body: 'Il PDF è identico all’anteprima, con testo selezionabile che i software di selezione leggono correttamente. Anche in Word.' },
    ],
    experience: 'Esperienza',
    saved: 'Salvato',
    role: 'Ruolo',
    company: 'Azienda',
    period: 'Periodo',
    present: 'oggi',
    results: 'Risultati',
    bullets: [
      'Guido un team di 6 persone tra brand e performance',
      'Costo per acquisizione ridotto del 22% in 12 mesi',
      'Lanciato l’e-commerce diretto: 11% del fatturato',
    ],
    importFile: 'CV_Giulia_2023.pdf',
    importing: 'Importazione in corso',
    adLabel: 'Annuncio',
    adTitle: 'Head of Marketing, Milano',
    keywords: ['budget', 'e-commerce', 'GA4', 'team', 'retail', 'performance'],
    /** Text around each keyword: adText[i] comes before keywords[i], the last item closes the ad. */
    adText: ['Cerchiamo una persona che gestisca il ', ' media, faccia crescere l’', ' e misuri i risultati con ', '. Guiderai un ', ' di cinque persone nel settore ', ', con obiettivi di ', ' trimestrali.'],
    match: 'Corrispondenza',
    keywordsLabel: 'Parole chiave',
    exportFile: 'CV-Giulia-Ferraro.pdf',
  },
  {
    scenes: [
      { title: 'Write it, or start from the CV you already have.', body: 'Upload a PDF or Word file and everything lands in the right fields. Or start from scratch: each section tells you what to include and what to leave out.' },
      { title: 'Pick a design. Change it whenever you like.', body: 'Twelve templates, eight colours, six typefaces. Your content stays put: you switch from one template to another in a single click.' },
      { title: 'Tailor your CV to every job ad.', body: 'Paste in the job advert and see which keywords are missing and which experience to bring forward. Without making anything up.' },
      { title: 'Download and send.', body: 'The PDF matches the preview exactly, with selectable text that applicant tracking systems read correctly. In Word too.' },
    ],
    experience: 'Experience',
    saved: 'Saved',
    role: 'Role',
    company: 'Company',
    period: 'Dates',
    present: 'present',
    results: 'Achievements',
    bullets: [
      'Lead a team of 6 across brand and performance',
      'Cut cost per acquisition by 22% in 12 months',
      'Launched direct online sales: 11% of revenue',
    ],
    importFile: 'CV_Emily_2023.pdf',
    importing: 'Importing',
    adLabel: 'Job advert',
    adTitle: 'Head of Marketing, Manchester',
    keywords: ['budget', 'e-commerce', 'GA4', 'team', 'retail', 'performance'],
    adText: ['We’re looking for someone to manage the media ', ', grow ', ' and measure results in ', '. You’ll lead a ', ' of five in the ', ' sector, with quarterly ', ' targets.'],
    match: 'Match',
    keywordsLabel: 'Keywords',
    exportFile: 'CV-Emily-Carter.pdf',
  },
);

export const sectionsMessages = defineMessages<{
  facts: string[];
  showcaseTitle: string; allTemplates: string; use: string;
  featuresTitle: string; features: { title: string; body: string }[];
  pricingTitle: string; pricingLead: string;
  faqTitle: string; faq: Pair[];
  ctaTitle: string; ctaAfter: string; create: string;
}>(
  {
    facts: ['12 modelli', '8 colori', '6 lingue', 'PDF e Word', 'Europass', 'Formato PA', 'Nessun abbonamento', 'Dati in Europa'],
    showcaseTitle: "Dodici modelli, nessuno uguale all'altro.",
    allTemplates: 'Tutti i modelli',
    use: 'Usa',
    featuresTitle: 'Tutto quello che serve per candidarti.',
    features: [
      { title: 'Importa il tuo CV', body: 'PDF, Word o profilo LinkedIn: in pochi secondi ritrovi tutto nei campi giusti.' },
      { title: 'Controllo di leggibilità', body: 'Ti segnaliamo date mancanti, frasi vaghe e risultati senza numeri.' },
      { title: 'Sei lingue', body: 'Italiano, inglese, francese, tedesco, spagnolo e portoghese, con le convenzioni di ogni paese.' },
      { title: 'Europass e concorsi', body: 'Il formato europeo e la versione per la pubblica amministrazione, con la dichiarazione ai sensi del D.P.R. 445/2000.' },
      { title: 'Lettera di presentazione', body: 'Una bozza scritta a partire dal tuo CV e dall’annuncio, da rifinire con parole tue.' },
      { title: 'Le tue candidature', body: 'Una bacheca per sapere dove hai inviato quale CV e a che punto sei.' },
    ],
    pricingTitle: 'Paghi solo quando scarichi.',
    pricingLead: 'Creare, modificare e provare tutti i modelli è gratis. Il primo download è incluso. Nessun abbonamento da disdire.',
    faqTitle: 'Domande frequenti',
    faq: [
      ['Il PDF è uguale a quello che vedo nell’editor?', 'Sì. Il PDF viene generato dalla stessa pagina che vedi in anteprima, con gli stessi caratteri e le stesse interruzioni di pagina.'],
      ['I software di selezione leggono il mio CV?', 'Il testo del PDF è selezionabile e nell’ordine giusto. Se candidi a grandi aziende, i modelli Classico, Essenziale e Compatto sono i più sicuri.'],
      ['Devo pagare un abbonamento?', 'No. Paghi una volta per ogni CV che scarichi. Puoi modificarlo e riscaricarlo quante volte vuoi.'],
      ['Posso importare il CV che ho già?', 'Sì, da PDF, Word o dal profilo LinkedIn esportato in PDF. Controlla sempre i campi dopo l’importazione.'],
      ['Va bene per i concorsi pubblici?', 'Il modello Europass PA include data di nascita, nazionalità e la dichiarazione sostitutiva ai sensi del D.P.R. 445/2000.'],
      ['Dove sono salvati i miei dati?', 'Su server nell’Unione Europea. Puoi scaricare o cancellare tutto in qualsiasi momento dall’area personale.'],
    ],
    ctaTitle: 'Il prossimo colloquio inizia da qui.',
    ctaAfter: ' modelli, un editor che non ti fa perdere tempo, un PDF pronto da inviare.',
    create: 'Crea il tuo CV',
  },
  {
    facts: ['12 templates', '8 colours', '6 languages', 'PDF and Word', 'Europass', 'Italian public-sector format', 'No subscription', 'Data stored in Europe'],
    showcaseTitle: 'Twelve templates, no two alike.',
    allTemplates: 'All templates',
    use: 'Use',
    featuresTitle: 'Everything you need to apply.',
    features: [
      { title: 'Import your CV', body: 'PDF, Word or your LinkedIn profile: within seconds everything is in the right fields.' },
      { title: 'Readability check', body: 'We flag missing dates, vague phrasing and achievements without numbers.' },
      { title: 'Six languages', body: 'Italian, English, French, German, Spanish and Portuguese, following the conventions of each country.' },
      { title: 'Europass and public sector', body: 'The European format, plus a version for Italian public administration with the declaration under D.P.R. 445/2000.' },
      { title: 'Cover letter', body: 'A draft based on your CV and the job advert, for you to finish in your own words.' },
      { title: 'Your applications', body: 'A board that shows where you sent which CV and how each application is going.' },
    ],
    pricingTitle: 'You only pay when you download.',
    pricingLead: 'Creating, editing and trying every template is free. Your first download is included. No subscription to cancel.',
    faqTitle: 'Frequently asked questions',
    faq: [
      ['Is the PDF the same as what I see in the editor?', 'Yes. The PDF is generated from the same page you see in the preview, with the same fonts and the same page breaks.'],
      ['Can applicant tracking systems read my CV?', 'The text in the PDF is selectable and in the right order. If you’re applying to large companies, the Classico, Essenziale and Compatto templates are the safest.'],
      ['Do I need a subscription?', 'No. You pay once for each CV you download, then edit it and download it again as often as you like.'],
      ['Can I import the CV I already have?', 'Yes, from PDF, Word or your LinkedIn profile exported as a PDF. Always check the fields after importing.'],
      ['Does it work for Italian public-sector applications?', 'The Europass PA template includes date of birth, nationality and the self-declaration under D.P.R. 445/2000.'],
      ['Where is my data stored?', 'On servers in the European Union. You can download or delete all of it at any time from your dashboard.'],
    ],
    ctaTitle: 'Your next interview starts here.',
    ctaAfter: ' templates, an editor that doesn’t waste your time, a PDF ready to send.',
    create: 'Create your CV',
  },
);

/** The three plans, shown on the home page and on the pricing page. */
export const planMessages = defineMessages<{ free: PlanCopy; one: PlanCopy; three: PlanCopy }>(
  {
    free: { name: 'Primo CV', price: '0', note: 'incluso con la registrazione', items: ['1 download PDF e Word', 'Tutti i modelli e colori', 'Controllo di leggibilità'] },
    one: { name: 'Un CV', price: '1,99', note: 'pagamento unico', items: ['Download illimitati di quel CV', 'Modifiche successive incluse', 'PDF e Word'] },
    three: { name: 'Tre CV', price: '4,99', note: 'pagamento unico', items: ['Tre CV diversi', 'Ideale per adattarli agli annunci', 'Nessuna scadenza'] },
  },
  {
    free: { name: 'First CV', price: '0', note: 'included when you sign up', items: ['1 PDF and Word download', 'Every template and colour', 'Readability check'] },
    one: { name: 'One CV', price: '1.99', note: 'one-off payment', items: ['Unlimited downloads of that CV', 'Later edits included', 'PDF and Word'] },
    three: { name: 'Three CVs', price: '4.99', note: 'one-off payment', items: ['Three different CVs', 'Ideal for tailoring to different job ads', 'No expiry'] },
  },
);

export const galleryMessages = defineMessages<{
  filters: Record<FilterId, string>; filterAria: string;
  layout: { single: string; 'two-column': string; creative: string; europass: string };
  withPhoto: string; noPhoto: string; topAts: string; empty: string; useThis: string;
  useAria: (name: string) => string; colorAria: (name: string) => string;
}>(
  {
    filters: { all: 'Tutti', single: 'Una colonna', 'two-column': 'Due colonne', creative: 'Creativi', europass: 'Europass', 'no-photo': 'Senza foto', ats: 'Più leggibili' },
    filterAria: 'Filtra i modelli',
    layout: { single: 'Una colonna', 'two-column': 'Due colonne', creative: 'Creativo', europass: 'Europass' },
    withPhoto: 'Con foto',
    noPhoto: 'Senza foto',
    topAts: 'Massima leggibilità',
    empty: 'Nessun modello con questi criteri.',
    useThis: 'Usa questo modello',
    useAria: (name) => `Usa il modello ${name}`,
    colorAria: (name) => `Colore del modello ${name}`,
  },
  {
    filters: { all: 'All', single: 'One column', 'two-column': 'Two columns', creative: 'Creative', europass: 'Europass', 'no-photo': 'No photo', ats: 'Most readable' },
    filterAria: 'Filter templates',
    layout: { single: 'One column', 'two-column': 'Two columns', creative: 'Creative', europass: 'Europass' },
    withPhoto: 'With photo',
    noPhoto: 'No photo',
    topAts: 'Most readable',
    empty: 'No templates match these filters.',
    useThis: 'Use this template',
    useAria: (name) => `Use the ${name} template`,
    colorAria: (name) => `${name} template colour`,
  },
);
