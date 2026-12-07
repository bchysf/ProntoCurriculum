import 'server-only';
import { z } from 'zod';
import { aiObject } from '../model';
import { salaryPrompt, salarySystem } from '../prompts/salary';
import { HttpError } from '@/lib/api';
import { stripEmoji } from '../shared';

/* AI salary estimate (the old backend's fallback when Adzuna had no data;
   the job-board providers are not ported). Results are cached in memory. */

const COUNTRIES: Record<string, { name: string; code: string; symbol: string }> = {
  it: { name: 'Italy', code: 'EUR', symbol: '€' },
  de: { name: 'Germany', code: 'EUR', symbol: '€' },
  fr: { name: 'France', code: 'EUR', symbol: '€' },
  es: { name: 'Spain', code: 'EUR', symbol: '€' },
  pt: { name: 'Portugal', code: 'EUR', symbol: '€' },
  nl: { name: 'Netherlands', code: 'EUR', symbol: '€' },
  at: { name: 'Austria', code: 'EUR', symbol: '€' },
  ie: { name: 'Ireland', code: 'EUR', symbol: '€' },
  be: { name: 'Belgium', code: 'EUR', symbol: '€' },
  gb: { name: 'United Kingdom', code: 'GBP', symbol: '£' },
  us: { name: 'United States', code: 'USD', symbol: '$' },
  ch: { name: 'Switzerland', code: 'CHF', symbol: 'CHF' },
  pl: { name: 'Poland', code: 'PLN', symbol: 'zł' },
  ca: { name: 'Canada', code: 'CAD', symbol: 'C$' },
  au: { name: 'Australia', code: 'AUD', symbol: 'A$' },
  nz: { name: 'New Zealand', code: 'NZD', symbol: 'NZ$' },
  ae: { name: 'United Arab Emirates', code: 'AED', symbol: 'AED' },
  sa: { name: 'Saudi Arabia', code: 'SAR', symbol: 'SAR' },
  qa: { name: 'Qatar', code: 'QAR', symbol: 'QAR' },
  kw: { name: 'Kuwait', code: 'KWD', symbol: 'KWD' },
  bh: { name: 'Bahrain', code: 'BHD', symbol: 'BHD' },
  om: { name: 'Oman', code: 'OMR', symbol: 'OMR' },
  br: { name: 'Brazil', code: 'BRL', symbol: 'R$' },
  za: { name: 'South Africa', code: 'ZAR', symbol: 'R' },
  in: { name: 'India', code: 'INR', symbol: '₹' },
  se: { name: 'Sweden', code: 'SEK', symbol: 'kr' },
  no: { name: 'Norway', code: 'NOK', symbol: 'kr' },
  dk: { name: 'Denmark', code: 'DKK', symbol: 'kr' },
  sg: { name: 'Singapore', code: 'SGD', symbol: 'S$' },
};

const SalaryOutput = z.object({ p25: z.number(), median: z.number(), p75: z.number(), note: z.string() });

export const SalaryRequest = z.object({
  title: z.string().trim().min(2, 'Indica un ruolo per la stima retributiva.').max(100),
  location: z.string().trim().max(80).default(''),
  country: z.string().trim().toLowerCase().refine((c) => c in COUNTRIES, 'Paese non supportato').default('it'),
});
export type SalaryRequest = z.input<typeof SalaryRequest>;
export type SalaryResponse = {
  currency: string; // ISO 4217, e.g. "EUR"
  currencySymbol: string;
  p25: number;
  median: number;
  p75: number;
  note: string;
  source: string;
  cached: boolean;
};

const TTL = 24 * 60 * 60_000;
const cache = new Map<string, { at: number; value: Omit<SalaryResponse, 'cached'> }>();

export async function estimateSalary(input: z.infer<typeof SalaryRequest>, signal?: AbortSignal): Promise<SalaryResponse> {
  const key = `${input.title.toLowerCase()}|${input.location.toLowerCase()}|${input.country}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return { ...hit.value, cached: true };

  const c = COUNTRIES[input.country];
  const place = input.location ? `${input.location}, ${c.name}` : c.name;
  const raw = await aiObject(SalaryOutput, salarySystem(), salaryPrompt(input.title, place, c.code, new Date().getFullYear()), {
    temperature: 0.2,
    maxOutputTokens: 400,
    signal,
  });

  const [p25, median, p75] = [raw.p25, raw.median, raw.p75].map((n) => Math.round(Number(n) || 0)).sort((a, b) => a - b);
  // Implausible answers (zero, hourly/monthly figures) are not shown.
  if (p25 <= 0 || median < 1000 || p75 > median * 5) {
    throw new HttpError(404, 'NO_ESTIMATE', 'Dati retributivi non disponibili per questa ricerca. Prova con un ruolo più generico o senza città.');
  }

  const value = { currency: c.code, currencySymbol: c.symbol, p25, median, p75, note: stripEmoji(raw.note).trim().slice(0, 300), source: `Stima AI ProntoCurriculum (${c.name})` };
  if (cache.size > 200) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    if (oldest) cache.delete(oldest[0]);
  }
  cache.set(key, { at: Date.now(), value });
  return { ...value, cached: false };
}
