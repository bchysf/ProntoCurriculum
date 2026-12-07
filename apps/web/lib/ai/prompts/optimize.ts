import { buildGoldStandardGuide, LANG_NAMES } from '../cvStandard';
import { LANG_NAMES_IT, withRules } from '../shared';
import type { CvLang } from '@/lib/resume/schema';

/* Prompts for the whole-CV rewrite (/api/ai/optimize) and the single-field
   rewrites (/api/ai/rewrite-field). The writing standard itself lives in
   cvStandard.ts; these builders add the task, the data and the output format. */

// The gold-standard guide describes bullets as "• " lines in one string. With
// structured output the bullets come back as an array, so this overrides it.
const BULLET_FORMAT_OVERRIDE = `OUTPUT FORMAT OVERRIDE (takes precedence over any formatting note above): bullets are returned as a JSON array of strings, one bullet per element, with NO leading bullet symbol, dash or number.`;

export function optimizeSystem(lang: CvLang): string {
  return withRules(`${buildGoldStandardGuide(lang)}\n\n${BULLET_FORMAT_OVERRIDE}`);
}

type OptimizeData = {
  lang: CvLang;
  facts: { yearsByRecentRoles: Record<string, number>; currentRole: string | null; bulletCaps: Record<string, number> };
  sourceJson: string;
};

function outputSpec(lang: CvLang): string {
  const langName = LANG_NAMES[lang];
  return `Return an object with:
- "title": standard role title in ${langName}
- "summary": 45-75 words, 3-4 sentences, one paragraph, in ${langName}
- "experience": one entry per experience of the input, same order, { "id": the original id unchanged, "bullets": [...] }. Use an empty bullets array when the original description is empty.
- "skillGroups": 2-4 categories { "name": category name in ${langName}, "skills": [...] }, 9-15 skills in total.`;
}

export function optimizePrompt({ lang, facts, sourceJson }: OptimizeData): string {
  return `━━ FACTS (computed from the CV - you may use these numbers) ━━
${JSON.stringify({ yearsByRecentRoles: facts.yearsByRecentRoles, currentRole: facts.currentRole ?? 'none', bulletCaps: facts.bulletCaps }, null, 1)}

━━ CANDIDATE CV (source of truth) ━━
${sourceJson}

${outputSpec(lang)}`;
}

export function optimizeRepairPrompt(data: OptimizeData & { draft: unknown; issues: string[] }): string {
  return `━━ FACTS ━━
${JSON.stringify({ yearsByRecentRoles: data.facts.yearsByRecentRoles, bulletCaps: data.facts.bulletCaps }, null, 1)}

━━ CANDIDATE CV (source of truth) ━━
${data.sourceJson}

━━ YOUR DRAFT ━━
${JSON.stringify(data.draft, null, 1)}

━━ PROBLEMS FOUND IN YOUR DRAFT (fix every one; keep everything else as good as it is) ━━
${data.issues.map((i) => `- ${i}`).join('\n')}

${outputSpec(data.lang)}`;
}

// ─── Single-field rewrites ─────────────────────────────────────────────────

/** A user instruction ("più conciso") may steer style, never facts. */
function instructionBlock(instruction?: string): string {
  if (!instruction?.trim()) return '';
  return `\nUSER INSTRUCTION (apply it to style, length, tone or emphasis only; it never authorises new facts, numbers, tools or results): "${instruction.trim()}"\n`;
}

export function summarySystem(lang: CvLang, thin: boolean, hasExperience: boolean, instruction?: string): string {
  const task = thin
    ? `The CV contains very little material. Write 1-2 short sentences (15-35 words) using ONLY the title and the facts below. Do NOT name any skill, task, tool, sector or achievement that is not literally in the CV - an honest short summary is far better than an invented one. The current summary's self-descriptions ("dinamico", "proattivo"...) are not facts: drop them.${hasExperience ? '' : ' The CV lists NO work experience: do not claim any experience, seniority or track record (no "esperienza consolidata", no "proven") - present the candidate by title and education/certifications only.'}`
    : 'Use only facts present in the CV below; the current summary is a draft to improve, not a source of new claims beyond what the experiences support.';
  return withRules(`${buildGoldStandardGuide(lang)}

TASK: write ONLY the PROFESSIONAL SUMMARY section for this CV, following section 2 of the standard above. Plain text, one paragraph, no quotes, no JSON, no heading.
${task}${instructionBlock(instruction)}`);
}

export function summaryPrompt(yearsByRecentRoles: Record<string, number>, sourceJson: string): string {
  return `━━ FACTS (computed - you may use these numbers) ━━
${JSON.stringify({ yearsByRecentRoles }, null, 1)}

━━ CANDIDATE CV (source of truth) ━━
${sourceJson}`;
}

export function summaryRepairPrompt(base: string, draft: string, issues: string[]): string {
  return `${base}

━━ YOUR DRAFT ━━
${draft}

━━ PROBLEMS (fix every one) ━━
${issues.map((i) => `- ${i}`).join('\n')}

Return ONLY the corrected summary text.`;
}

export type ExperienceMode = 'improve' | 'rephrase' | 'apply-tip';

export function experienceSystem(lang: CvLang, mode: ExperienceMode, opts: { tip?: string; instruction?: string; cap: number }): string {
  const langName = LANG_NAMES_IT[lang];
  const rules = `Regole: massimo ${opts.cap} bullet, ognuno 10-25 parole, formula AZIONE + COSA + COME (metodo o strumento) + RISULTATO, stile impersonale, tutto in ${langName}. Ogni numero deve comparire nel testo originale: mai inventarne.`;
  let task: string;
  if (mode === 'rephrase') {
    task = `Questa descrizione di esperienza è già stata ottimizzata. Scrivi una VARIAZIONE in ${langName}:
- Usa parole diverse, diversa enfasi, diverso ordine dei bullet
- Mantieni gli stessi fatti, numeri e risultati: non inventarne di nuovi
- Stesso livello di impatto, stesso stile impersonale`;
  } else if (mode === 'apply-tip') {
    task = `Hai dato questo suggerimento specifico per migliorare una descrizione di esperienza: "${(opts.tip ?? '').trim()}"
Riscrivi la descrizione APPLICANDO ESATTAMENTE questo suggerimento: non un rewrite generico, incorpora precisamente ciò che il suggerimento chiede (la keyword o la riformulazione indicata). Se il suggerimento chiede un dato che non è nel testo originale né deducibile con certezza, integra la struttura suggerita senza inventare il numero (usa una formulazione qualitativa specifica invece di un numero inventato).`;
  } else {
    task = `Riscrivi questa descrizione di esperienza lavorativa in ${langName}. Sii spietato con le parole inutili: solo impatto concreto, zero verbosità.`;
  }
  return withRules(`${buildGoldStandardGuide(lang)}

${BULLET_FORMAT_OVERRIDE}

${task}
${rules}${instructionBlock(opts.instruction)}
Restituisci l'oggetto con "bullets": la lista dei bullet.`);
}

export function experiencePrompt(role: string, company: string, description: string): string {
  return `Ruolo: ${role || 'non specificato'} presso ${company || 'azienda'}
Descrizione attuale:
"""
${description}
"""`;
}

export function roleTitleSystem(lang: CvLang, hasCurrent: boolean): string {
  const langName = LANG_NAMES_IT[lang];
  return withRules(`Sei un HR Director senior. Devi ${hasCurrent ? 'migliorare la formulazione del' : 'dedurre il'} titolo professionale (job title) di un'esperienza lavorativa su un CV, in ${langName}.
Regole: titolo breve (2-5 parole), standard di settore, senza azienda o date, senza virgolette. Mai alzare la seniority rispetto a quanto descritto.
Restituisci SOLO il titolo in ${langName}. Niente JSON, niente virgolette esterne, niente spiegazioni.`);
}

export function roleTitlePrompt(currentRole: string, company: string, description: string): string {
  return `${currentRole ? `Titolo attuale (da rendere più professionale/standard, mantenendo il significato): "${currentRole}"` : 'Nessun titolo è stato ancora inserito: deducilo dalla descrizione sottostante.'}
Azienda: ${company || 'non specificata'}
Descrizione dell'esperienza: "${description || 'non specificata'}"`;
}

export function headlineSystem(lang: CvLang, instruction?: string): string {
  const langName = LANG_NAMES_IT[lang];
  return withRules(`Sei un HR Director senior. Migliora il titolo professionale (headline sotto il nome) di questo CV, in ${langName}.
Regole: breve (2-6 parole), il nome standard di mercato del ruolo come lo cercherebbe un recruiter, specifico, senza virgolette, senza nome azienda, senza slogan. Mai alzare la seniority o cambiare famiglia di ruolo rispetto alle esperienze.${instructionBlock(instruction)}
Restituisci SOLO il titolo in ${langName}. Niente JSON, niente virgolette esterne, niente spiegazioni.`);
}

export function headlinePrompt(title: string, recentRoles: string[]): string {
  return `Titolo attuale: "${title}"
Ruoli recenti: ${recentRoles.length ? recentRoles.join('; ') : 'nessuno'}`;
}

export function skillsSystem(lang: CvLang, existing: string[]): string {
  const langName = LANG_NAMES_IT[lang];
  return withRules(`Sei un HR Director senior. Analizza questa esperienza lavorativa ed estrai le competenze (skill) realmente dimostrate, in ${langName}.
Regole: 3-6 competenze specifiche e concrete (strumenti, tecnologie, metodologie, aree di competenza), 1-4 parole ciascuna. Mai soft skill generiche isolate, mai lingue parlate.
Deducile SOLO da ciò che è scritto nella descrizione e dal ruolo/azienda: non inventare strumenti o tecnologie mai citati né deducibili con certezza dal contesto.
${existing.length ? `Competenze già presenti (non ripeterle): ${existing.join(', ')}.` : ''}
Restituisci l'oggetto con "suggestions": la lista delle competenze in ${langName}.`);
}

export function tipsSystem(lang: CvLang): string {
  const langName = LANG_NAMES_IT[lang];
  return withRules(`Sei un HR Director senior. Hai appena letto la descrizione di un'esperienza lavorativa su un CV.
Il tuo compito è dare 3 suggerimenti SPECIFICI e AZIONABILI per migliorarla.
I suggerimenti riguardano: dati mancanti (numeri, percentuali, budget, dimensione del team), risultati non quantificati, keyword di settore assenti, o formulazioni deboli.
Ogni suggerimento è una frase breve e diretta, in ${langName}, che dice esattamente cosa aggiungere o cambiare. Puoi indicare un esempio di formulazione, ma chiarisci che il dato va sostituito con quello reale del candidato.
Esempi di forma: "Aggiungi il numero di persone coordinate (es. 'Coordinamento di N specialisti')", "Specifica il budget gestito", "Cita il risultato finale del progetto".
Restituisci l'oggetto con "suggestions": esattamente 3 stringhe.`);
}
