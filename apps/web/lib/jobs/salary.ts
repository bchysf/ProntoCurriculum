import 'server-only';

import type { Salary } from './types';
import { currencyFor } from './geo';

/* Salary parsing for providers that only give text ("$31.85 - $52.76 per hour",
   "£48.74k - £53.05k per year", "35.000 - 42.000 EUR") or bare numbers with no
   period. */

type Period = Salary['period'];

const CUR_TOKEN = String.raw`(?:US\$|CA\$|C\$|CAD\$|A\$|AU\$|AUD\$|\$|£|€|CHF|USD|CAD|GBP|EUR|AUD|PLN|zł|zl)`;
const NUM_TOKEN = String.raw`(\d{1,3}(?:[,.   ]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d+)?)\s*([kKmM](?![a-z]))?`;

function currencyOf(token: string | undefined, country: string): string | null {
  if (!token) return null;
  const t = token.toUpperCase();
  if (t === 'US$' || t === 'USD') return 'USD';
  if (t === 'CA$' || t === 'C$' || t === 'CAD$' || t === 'CAD') return 'CAD';
  if (t === 'A$' || t === 'AU$' || t === 'AUD$' || t === 'AUD') return 'AUD';
  if (t === '£' || t === 'GBP') return 'GBP';
  if (t === '€' || t === 'EUR') return 'EUR';
  if (t === 'CHF') return 'CHF';
  if (t === 'PLN' || t === 'ZŁ' || t === 'ZL') return 'PLN';
  if (t === '$') return country === 'ca' ? 'CAD' : country === 'au' ? 'AUD' : 'USD';
  return null;
}

export function parseAmount(raw: string, suffix?: string): number | null {
  let s = raw.replace(/[\s  ]/g, '');
  let n: number;
  const dec = s.match(/^(.*)[.,](\d{1,2})$/);
  if (dec && (/[.,]/.test(dec[1]!) || suffix || dec[1]!.length <= 3)) {
    n = Number(dec[1]!.replace(/[.,]/g, '') + '.' + dec[2]);
  } else {
    s = s.replace(/[.,](?=\d{3}(\D|$))/g, '');
    n = Number(s.replace(',', '.'));
  }
  if (!Number.isFinite(n)) return null;
  if (suffix === 'k' || suffix === 'K') n *= 1000;
  if (suffix === 'm' || suffix === 'M') n *= 1_000_000;
  return n;
}

export function periodFromText(text: string): Period | null {
  const t = text.toLowerCase();
  if (/(?:\b(?:per|an|a|each)|\/)\s*(hour|hr|h)\b|hourly|\bph\b|all'ora|l'heure|de l.heure|\/heure|pro stunde|stundenlohn|stündlich|por hora|per uur/.test(t)) return 'hour';
  if (/(?:\b(?:per|a)|\/)\s*(day|diem)\b|daily rate|\bdaily\b|day rate|al giorno|giornalier|par jour|pro tag|tagessatz|por d[ií]a/.test(t)) return 'day';
  if (/(?:\b(?:per|a)|\/)\s*(week|wk)\b|weekly|a settimana|par semaine|pro woche|por semana/.test(t)) return 'week';
  if (/(?:\b(?:per|a)|\/)\s*(month|mo)\b|monthly|al mese|mensil|par mois|mensuel|pro monat|monatlich|al mes\b|mensual|per maand/.test(t)) return 'month';
  if (/(?:\b(?:per|a)|\/)\s*(year|yr|annum)\b|annual|yearly|\bp\.?a\.?\b|all'anno|annu[oi]\b|\bral\b|par an\b|annuel|pro jahr|j[aä]hrlich|al a[nñ]o|anual|per jaar/.test(t)) return 'year';
  return null;
}

/** Period from magnitude, for providers that give a number and nothing else. */
export function periodFromMagnitude(value: number): Period {
  if (value <= 250) return 'hour';
  if (value <= 1500) return 'day';
  if (value <= 20000) return 'month';
  return 'year';
}

export function makeSalary(
  min: number | null | undefined,
  max: number | null | undefined,
  currency: string,
  period?: Period | null,
): Salary | null {
  let lo = typeof min === 'number' && Number.isFinite(min) && min > 0 ? min : null;
  let hi = typeof max === 'number' && Number.isFinite(max) && max > 0 ? max : null;
  if (lo === null && hi === null) return null;
  if (lo !== null && hi !== null && lo > hi) [lo, hi] = [hi, lo];
  const p = period ?? periodFromMagnitude(hi ?? lo!);
  const round = (n: number | null) => (n === null ? null : p === 'hour' ? Math.round(n * 100) / 100 : Math.round(n));
  return { min: round(lo), max: round(hi), currency, period: p };
}

const RANGE_RE = new RegExp(
  String.raw`(${CUR_TOKEN})?\s?${NUM_TOKEN}\s*(${CUR_TOKEN})?\s*(?:-|–|—|to|a|bis|à|hasta|and)\s*(${CUR_TOKEN})?\s?${NUM_TOKEN}\s*(${CUR_TOKEN})?`,
  'i',
);
const SINGLE_RE = new RegExp(String.raw`(${CUR_TOKEN})?\s?${NUM_TOKEN}\s*(${CUR_TOKEN})?`, 'i');

/** Parses a provider's salary string. Currency defaults to the country's. */
export function parseSalaryText(text: string | null | undefined, country: string): Salary | null {
  if (!text) return null;
  const t = text.replace(/ /g, ' ').trim();
  if (!t || !/\d/.test(t)) return null;
  const range = t.match(RANGE_RE);
  let min: number | null = null;
  let max: number | null = null;
  let cur: string | null = null;
  if (range) {
    const [, c1, n1, k1, c2, c3, n2, k2, c4] = range;
    // "35-50k": the k on the upper bound applies to both.
    const k = k1 ?? (k2 && Number((n1 ?? '').replace(/[^\d]/g, '')) < 1000 ? k2 : undefined);
    min = parseAmount(n1!, k);
    max = parseAmount(n2!, k2);
    cur = currencyOf(c1 ?? c2 ?? c3 ?? c4, country);
  } else {
    const single = t.match(SINGLE_RE);
    if (!single) return null;
    const [, c1, n1, k1, c2] = single;
    min = parseAmount(n1!, k1);
    max = null;
    cur = currencyOf(c1 ?? c2, country);
  }
  const s = makeSalary(min, max, cur ?? currencyFor(country), periodFromText(t));
  if (!s) return null;
  // Guard against picking up years or headcounts.
  const top = s.max ?? s.min ?? 0;
  if (s.period === 'year' && top < 1000) return null;
  return s;
}

const TEXT_RANGE_RE = new RegExp(
  String.raw`(${CUR_TOKEN})\s?${NUM_TOKEN}\s*(?:${CUR_TOKEN})?\s*(?:-|–|—|to)\s*(?:${CUR_TOKEN})?\s?${NUM_TOKEN}(?:\s*(USD|CAD|GBP|EUR|AUD|CHF|PLN))?`,
  'gi',
);

/** Finds a pay range inside a long description (ATS postings put the US/CA
    pay-transparency range near the end). Requires a currency marker. */
export function findSalaryInText(text: string, country: string): Salary | null {
  for (const m of text.matchAll(TEXT_RANGE_RE)) {
    const [whole, c1, n1, k1, n2, k2, code] = m;
    const k = k1 ?? (k2 && Number((n1 ?? '').replace(/[^\d]/g, '')) < 1000 ? k2 : undefined);
    const min = parseAmount(n1!, k);
    const max = parseAmount(n2!, k2);
    if (!min || !max) continue;
    const idx = m.index ?? 0;
    const around = text.slice(Math.max(0, idx - 160), idx + whole.length + 60);
    if (!/salary|pay|compensation|base|range|wage|rate|ote|earn|remunera|stipendio|retribuzione|salaire|gehalt|salario|sueldo/i.test(around)) continue;
    const cur = currencyOf(code ?? c1, country) ?? currencyFor(country);
    const period = periodFromText(text.slice(idx, idx + whole.length + 40));
    const s = makeSalary(min, max, cur, period);
    if (!s) continue;
    // Funding rounds and revenue figures are far above any salary.
    if (s.period === 'year' && ((s.max ?? 0) > 1_500_000 || (s.min ?? 0) < 10_000)) continue;
    if (s.period === 'hour' && (s.max ?? 0) > 500) continue;
    return s;
  }
  return null;
}
