import { defineMessages } from '@/lib/i18n';

/* Copy of the pricing and templates pages (server-rendered views in
   components/views/marketing.tsx). */

type Pair = readonly [string, string];

export const pricingPageMessages = defineMessages<{
  metaTitle: string; metaDescription: string;
  title: string; lead: string;
  freeTitle: string; free: string[];
  steps: Pair[];
  faqTitle: string; faq: Pair[];
}>(
  {
    metaTitle: 'Prezzi',
    metaDescription:
      'Crei e modifichi il CV gratis, il primo download è incluso. Poi 1,99 euro per un CV o 4,99 euro per tre, con pagamento unico. Nessun abbonamento.',
    title: 'Paghi un CV, non un abbonamento.',
    lead: 'Crei, modifichi e provi tutti i modelli senza pagare. Il primo download è incluso con la registrazione.',
    freeTitle: 'Sempre gratis, anche senza pagare nulla.',
    free: [
      'Tutti i dodici modelli, gli otto colori e i sei caratteri, con l’editor completo e l’anteprima che si aggiorna mentre scrivi.',
      'Puoi importare il CV che hai già da PDF, Word o LinkedIn, controllarne la leggibilità e adattarlo a un annuncio.',
      'Lettere di presentazione e bacheca delle candidature sono incluse, e i tuoi dati li esporti o li cancelli quando vuoi.',
      'Il primo download in PDF e Word è compreso nella registrazione.',
    ],
    steps: [
      ['Prepari il CV', 'Scrivi o importa, scegli modello e colore. Tutto salvato in automatico.'],
      ['Scarichi', 'Il primo CV è incluso. Dal secondo scegli se sbloccarne uno o tre.'],
      ['Lo aggiorni quando vuoi', 'Un CV sbloccato resta tuo: lo modifichi e lo riscarichi senza costi aggiuntivi.'],
    ],
    faqTitle: 'Pagamenti',
    faq: [
      ['Cosa significa “sbloccare” un CV?', 'Quando scarichi un CV per la prima volta usi un credito. Da quel momento quel CV si può modificare e riscaricare in PDF o Word quante volte vuoi.'],
      ['Il pacchetto da tre scade?', 'No. I crediti restano sul tuo account finché non li usi.'],
      ['Come posso pagare?', 'Con carta di credito o debito tramite Stripe. Non salviamo i dati della carta.'],
      ['Posso avere la fattura o la ricevuta?', 'Stripe invia la ricevuta all’indirizzo email indicato durante il pagamento.'],
      ['E se il PDF non mi convince?', 'Puoi vedere l’anteprima completa prima di pagare: il PDF è identico a quello che vedi nell’editor. Per qualsiasi problema scrivici e lo risolviamo.'],
    ],
  },
  {
    metaTitle: 'Pricing',
    metaDescription:
      'Create and edit your CV for free, with your first download included. After that it’s €1.99 for one CV or €4.99 for three, paid once. No subscription.',
    title: 'Pay for a CV, not a subscription.',
    lead: 'Create, edit and try every template without paying. Your first download is included when you sign up.',
    freeTitle: 'Always free, even if you never pay a thing.',
    free: [
      'All twelve templates, eight colours and six typefaces, with the full editor and a preview that updates as you type.',
      'Import the CV you already have from PDF, Word or LinkedIn, check how readable it is and tailor it to a job advert.',
      'Cover letters and the applications board are included, and you can export or delete your data whenever you like.',
      'Your first PDF and Word download comes with signing up.',
    ],
    steps: [
      ['Build your CV', 'Write or import, then pick a template and colour. Everything is saved automatically.'],
      ['Download', 'Your first CV is included. From the second one on, choose whether to unlock one or three.'],
      ['Update it whenever you like', 'An unlocked CV stays yours: edit it and download it again at no extra cost.'],
    ],
    faqTitle: 'Payments',
    faq: [
      ['What does “unlocking” a CV mean?', 'The first time you download a CV, you use one credit. From then on you can edit that CV and download it again as a PDF or Word file as many times as you like.'],
      ['Does the three-CV pack expire?', 'No. Your credits stay on your account until you use them.'],
      ['How can I pay?', 'By credit or debit card through Stripe. We don’t store your card details.'],
      ['Can I get an invoice or a receipt?', 'Stripe emails a receipt to the address you give at checkout.'],
      ['What if I’m not happy with the PDF?', 'You can see the full preview before paying: the PDF is identical to what you see in the editor. If anything goes wrong, write to us and we’ll put it right.'],
    ],
  },
);

export const templatesPageMessages = defineMessages(
  {
    metaTitle: 'Modelli di curriculum vitae da scaricare in PDF',
    metaDescription:
      'Dodici modelli di CV in italiano: a una o due colonne, con o senza foto, Europass e formato per concorsi pubblici. Cambi modello quando vuoi, il contenuto resta.',
    title: 'Modelli di curriculum per ogni candidatura.',
    lead: 'Dodici modelli pensati per il mercato italiano. Scegli quello che ti somiglia: puoi cambiarlo in qualsiasi momento senza riscrivere nulla.',
  },
  {
    metaTitle: 'CV templates to download as PDF',
    metaDescription:
      'Twelve CV templates in English: one or two columns, with or without a photo, Europass and a format for Italian public-sector applications. Switch template whenever you like and your content stays.',
    title: 'CV templates for every application.',
    lead: 'Twelve templates, each with its own structure. Pick the one that feels like you: you can change it at any time without rewriting a word.',
  },
);
