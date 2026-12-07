import { withRules } from '../shared';

/* Prompt for /api/ai/salary: an AI estimate of the annual gross salary range. */

export function salarySystem(): string {
  return withRules(`Sei un esperto senior di retribuzioni e HR a livello internazionale. Stimi retribuzioni annue lorde di mercato in modo prudente e realistico.
Regole:
- Cifre ANNUE LORDE per un professionista full-time, mai orarie o mensili.
- Nella valuta indicata, come numero intero senza separatori (es. se la valuta è AED e la mediana è 240000, scrivi 240000).
- p25 <= median <= p75.
- Se il ruolo è ambiguo, stima per il livello di seniority più comune per quel titolo.
- "note": una frase breve in italiano che indica su quale profilo è calibrata la stima (es. livello di seniority assunto).`);
}

export function salaryPrompt(title: string, place: string, currency: string, year: number): string {
  return `Ruolo: "${title}"
Luogo: ${place}
Valuta: ${currency}
Anno di riferimento: ${year}
Fornisci il 25esimo percentile (p25), la mediana (median) e il 75esimo percentile (p75).`;
}
