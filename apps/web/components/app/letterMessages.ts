import { defineMessages, INTL, type Locale } from '@/lib/i18n';

/* Strings of the cover letter list, the new-letter dialog and the letter
   editor. `letterCopy` is the text that ends up inside a letter: it follows
   the letter's own language, not the site's. */

export const timeMessages = defineMessages(
  {
    now: 'adesso',
    minutes: (n: number) => `${n} min fa`,
    hours: (n: number) => `${n} ore fa`,
    yesterday: 'ieri',
  },
  {
    now: 'just now',
    minutes: (n: number) => `${n} min ago`,
    hours: (n: number) => (n === 1 ? '1 hour ago' : `${n} hours ago`),
    yesterday: 'yesterday',
  },
);

/** Short relative time for lists ("5 min fa", "ieri", "3 dic"). */
export const when = (iso: string, locale: Locale) => {
  const t = timeMessages[locale];
  const d = new Date(iso), diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return t.now;
  if (diff < 3600) return t.minutes(Math.floor(diff / 60));
  if (diff < 86400) return t.hours(Math.floor(diff / 3600));
  if (diff < 172800) return t.yesterday;
  return d.toLocaleDateString(INTL[locale], { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
};

/** Language a letter's own text is written in: Italian or English letters
 *  keep theirs, any other language falls back to the site's. */
export const letterLocale = (lang: string | null | undefined, site: Locale): Locale =>
  lang === 'IT' ? 'it' : lang === 'EN' ? 'en' : site;

export const letterCopy = defineMessages(
  {
    subject: (role: string) => `Oggetto: candidatura per la posizione di ${role}`,
    recipientTeam: (company: string) => `Gentile team di ${company},`,
    recipientGeneric: 'Gentile Responsabile della selezione,',
    signOff: 'Cordiali saluti,',
    recipientPlaceholder: 'Gentile team di...',
    yourName: 'Il tuo nome',
    company: 'Azienda',
  },
  {
    subject: (role: string) => `Re: Application for the role of ${role}`,
    recipientTeam: (company: string) => `Dear ${company} team,`,
    recipientGeneric: 'Dear Hiring Manager,',
    signOff: 'Kind regards,',
    recipientPlaceholder: 'Dear Hiring Manager,',
    yourName: 'Your name',
    company: 'Company',
  },
);

export const lettersMessages = defineMessages(
  {
    title: 'Lettere di presentazione',
    intro: 'Scegli un CV, indica azienda e ruolo: ottieni una bozza basata sulle tue esperienze reali, da rifinire e copiare.',
    newLetter: 'Nuova lettera',
    noCompany: 'Azienda non indicata',
    noRole: 'Ruolo non indicato',
    edited: (when: string) => `Modificata ${when}`,
    open: 'Apri',
    emptyTitle: 'La tua prima lettera parte dal CV.',
    emptyText: 'Usiamo solo esperienze e risultati che hai già scritto: niente numeri inventati. Tu rifinisci il testo e lo copi nella candidatura.',
    emptyCta: 'Scrivi la lettera',
    tailoredFor: (company: string) => `Adattato per ${company}`,
    cvEdited: (when: string) => `Modificato ${when}`,
    steps: ['Leggo il tuo CV', 'Leggo l’annuncio', 'Scrivo la lettera', 'Controllo date e numeri', 'Salvo la bozza'],
    tones: {
      human: { label: 'Naturale', hint: 'Frasi brevi e dirette, come scriveresti a una persona.' },
      formal: { label: 'Formale', hint: 'Registro istituzionale, adatto a enti, banche e studi.' },
      enthusiastic: { label: 'Motivato', hint: 'Energico e orientato alla crescita, senza superlativi.' },
      concise: { label: 'Sintetico', hint: 'Poche righe, solo i risultati che contano.' },
      executive: { label: 'Direttivo', hint: 'Visione e impatto sul business, per ruoli di responsabilità.' },
    },
    writeFailed: 'Non è stato possibile scrivere la lettera.',
    createFailed: 'Non è stato possibile creare la lettera.',
    close: 'Chiudi',
    cancel: 'Annulla',
    startFrom: 'Parti da questo CV',
    noCv: ['Non hai ancora un CV.', 'Creane uno', 'oppure scrivi la lettera da zero.'] as [string, string, string],
    company: 'Azienda',
    role: 'Ruolo',
    companyPlaceholder: 'Es. Lavazza',
    rolePlaceholder: 'Es. Product manager',
    adLabel: 'Testo dell’annuncio (facoltativo)',
    adPlaceholder: 'Incolla qui l’annuncio: la lettera riprenderà i requisiti che corrispondono alle tue esperienze.',
    tone: 'Tono',
    blank: 'Scrivi da zero',
    generate: 'Scrivi la bozza',
    needRole: 'Indica almeno il ruolo.',
  },
  {
    title: 'Cover letters',
    intro: 'Pick a CV and add the company and role to get a draft built on your real experience, ready to polish and copy.',
    newLetter: 'New letter',
    noCompany: 'No company given',
    noRole: 'No role given',
    edited: (when: string) => `Edited ${when}`,
    open: 'Open',
    emptyTitle: 'Your first letter starts from your CV.',
    emptyText: 'We only use the experience and results you have already written, with no made-up figures. You polish the text and paste it into your application.',
    emptyCta: 'Write the letter',
    tailoredFor: (company: string) => `Tailored for ${company}`,
    cvEdited: (when: string) => `Edited ${when}`,
    steps: ['Reading your CV', 'Reading the job ad', 'Writing the letter', 'Checking dates and figures', 'Saving the draft'],
    tones: {
      human: { label: 'Natural', hint: 'Short, direct sentences, the way you would write to a person.' },
      formal: { label: 'Formal', hint: 'A formal register, suited to public bodies, banks and professional firms.' },
      enthusiastic: { label: 'Motivated', hint: 'Energetic and focused on growth, without superlatives.' },
      concise: { label: 'Concise', hint: 'A few lines, only the results that count.' },
      executive: { label: 'Executive', hint: 'Vision and business impact, for leadership roles.' },
    },
    writeFailed: 'We could not write the letter.',
    createFailed: 'We could not create the letter.',
    close: 'Close',
    cancel: 'Cancel',
    startFrom: 'Start from this CV',
    noCv: ['You don’t have a CV yet.', 'Create one', 'or write the letter from scratch.'],
    company: 'Company',
    role: 'Role',
    companyPlaceholder: 'e.g. Unilever',
    rolePlaceholder: 'e.g. Product manager',
    adLabel: 'Job ad text (optional)',
    adPlaceholder: 'Paste the job ad here: the letter will pick up the requirements that match your experience.',
    tone: 'Tone',
    blank: 'Start from scratch',
    generate: 'Write the draft',
    needRole: 'Add at least the role.',
  },
);

export const letterEditorMessages = defineMessages(
  {
    back: 'Tutte le lettere',
    untitled: 'Lettera',
    noRole: 'Ruolo non indicato',
    fromCv: (title: string) => ` · dal CV “${title}”`,
    copied: 'Copiato',
    copyText: 'Copia testo',
    delete: 'Elimina',
    cancel: 'Annulla',
    deleteLetter: 'Elimina lettera',
    company: 'Azienda',
    role: 'Ruolo',
    recipient: 'Saluto iniziale',
    opening: 'Apertura',
    body: 'Paragrafi centrali',
    addParagraph: 'Aggiungi paragrafo',
    closing: 'Chiusura',
    signOff: 'Formula di saluto e firma',
    moveParagraph: (n: number) => `Sposta paragrafo ${n}`,
    paragraph: (n: number) => `Paragrafo ${n}`,
    remove: 'Rimuovi',
    saving: 'Salvataggio',
    saved: 'Salvato',
    notSaved: 'Non salvato',
    retry: 'Riprova',
  },
  {
    back: 'All letters',
    untitled: 'Letter',
    noRole: 'No role given',
    fromCv: (title: string) => ` · from the CV “${title}”`,
    copied: 'Copied',
    copyText: 'Copy text',
    delete: 'Delete',
    cancel: 'Cancel',
    deleteLetter: 'Delete letter',
    company: 'Company',
    role: 'Role',
    recipient: 'Greeting',
    opening: 'Opening',
    body: 'Main paragraphs',
    addParagraph: 'Add paragraph',
    closing: 'Closing',
    signOff: 'Sign-off and signature',
    moveParagraph: (n: number) => `Move paragraph ${n}`,
    paragraph: (n: number) => `Paragraph ${n}`,
    remove: 'Remove',
    saving: 'Saving',
    saved: 'Saved',
    notSaved: 'Not saved',
    retry: 'Try again',
  },
);
