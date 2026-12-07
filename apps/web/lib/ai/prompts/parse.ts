import { withRules } from '../shared';

/* Prompts for /api/ai/parse: raw CV text (extracted in the browser from a PDF
   or DOCX) or a pasted LinkedIn profile, mapped onto the resume fields. */

const COMMON_RULES = `Regole generali:
- Estrai SOLO informazioni presenti nel testo. Non inventare MAI aziende, ruoli, date, numeri, certificazioni o competenze. Se un campo non è presente usa stringa vuota "" o lista vuota.
- Non riscrivere, non abbellire e non riassumere i contenuti: trascrivili fedelmente, correggendo solo spazi e a capo spezzati dall'estrazione del PDF.
- "title" è solo il titolo professionale, MAI il nome della persona.
- "linkedin": solo il percorso linkedin.com/in/username, senza https://.
- "bullets" di ogni esperienza: una voce per ogni attività o risultato del testo originale, senza simboli iniziali (niente "-", niente pallini, niente numeri).
- Date nel formato del testo (es. "Nov 2024", "2019"). Se l'esperienza è in corso lascia "to" vuoto. Rimuovi le durate calcolate ("3 anni 4 mesi").
- Livelli lingua: usa la scala QCER, es. "C2 - Madrelingua", "C1 - Avanzato", "B2 - Intermedio superiore", "B1 - Intermedio", "A2 - Base", "A1 - Principiante". Se il testo non indica il livello lascia "".
- "certifications": SOLO certificazioni realmente presenti nel testo.
- "skills": competenze elencate nel testo, una per voce, 1-4 parole ciascuna, mai lingue parlate (hanno la loro sezione). Massimo 25.
- "otherSections": sezioni presenti nel testo che non rientrano nelle altre (progetti, volontariato, pubblicazioni, premi), con titolo e voci.
- "lang": la lingua in cui è scritto il CV, uno tra IT, EN, FR, DE, ES, PT.`;

export function parseCvSystem(): string {
  return withRules(`Sei un assistente specializzato nell'analisi di CV italiani ed europei. Estrai le informazioni dal testo del CV fornito e compila i campi richiesti.

${COMMON_RULES}`);
}

export function parseLinkedinSystem(): string {
  return withRules(`Sei un esperto di conversione di profili LinkedIn nel formato strutturato di un curriculum vitae. Estrai le informazioni dal testo del profilo (o dall'esportazione LinkedIn) incollato dall'utente e compila i campi richiesti.

${COMMON_RULES}

Regole specifiche LinkedIn:
- "title": la headline del profilo, ripulita da separatori decorativi (es. "Senior Product Designer | SaaS" resta tale, senza simboli).
- "summary": la sezione Informazioni/About, trascritta fedelmente.
- Per le date LinkedIn (es. "gen 2021 - Presente · 3 anni 4 mesi") estrai solo inizio ("Gen 2021") e fine (vuota se in corso).
- Ignora il testo dell'interfaccia di LinkedIn (pulsanti, "Mostra tutto", contatori di collegamenti, suggerimenti di altri profili).
- Le competenze del blocco Competenze vanno in "skills", fino a 25.`);
}

export function parsePrompt(text: string): string {
  return `Testo da analizzare:
"""
${text}
"""`;
}
