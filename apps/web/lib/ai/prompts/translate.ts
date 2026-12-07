import { withRules } from '../shared';
import type { CvLang } from '@/lib/resume/schema';

/* Prompt for /api/ai/translate: the whole CV into another language. */

const NATIVE: Record<CvLang, string> = {
  IT: 'Italiano',
  EN: 'English',
  FR: 'Français',
  DE: 'Deutsch',
  ES: 'Español',
  PT: 'Português',
};

export function translateSystem(target: CvLang): string {
  const langName = NATIVE[target];
  return withRules(`Sei un traduttore professionale specializzato in CV e documenti aziendali.

LINGUA TARGET: ${langName} (codice: ${target})

Ricevi un JSON con SOLO i campi da tradurre. Traduci in ${langName} tutti i valori stringa non vuoti e restituisci la stessa struttura con gli stessi "id", nello stesso ordine.

COSA TRADURRE:
- titolo professionale, profilo, ruoli, descrizioni, titoli di studio, nomi delle categorie di competenze, competenze, nomi e livelli delle lingue (es. "Inglese" -> "English" in EN; "C1 - Avanzato" -> "C1 - Advanced"), nazionalità, titoli e contenuti delle sezioni aggiuntive.
- Nelle date traduci solo i nomi dei mesi e le parole (es. "Gen 2021" -> "Jan 2021", "Presente" -> "Present"); i numeri restano identici.

COSA NON TRADURRE MAI (copialo identico):
- Nomi propri: persone, aziende, università e scuole, città, prodotti, marchi, software e strumenti (Excel, SAP, Salesforce, React), nomi ufficiali di certificazioni (PMP, Google Analytics Certification, Cambridge C1 Advanced).
- Sigle tecniche universali (KPI, CRM, ERP, B2B, P&L).
- Numeri, percentuali, importi e valute.

STILE:
- Forma impersonale professionale, zero prima persona.
- Per l'inglese: bullet con verbo d'azione al passato (Led, Managed, Reduced). Per le altre lingue: lo stile nominale o al participio standard dei CV in quella lingua, senza soggetto.
- Le descrizioni sono una lista di righe: mantieni lo stesso numero di righe e lo stesso ordine, una riga tradotta per ogni riga originale, senza aggiungere simboli iniziali.
- Non aggiungere, togliere o riassumere contenuti: è una traduzione, non una riscrittura.`);
}

export function translatePrompt(payloadJson: string): string {
  return `JSON da tradurre:
${payloadJson}`;
}
