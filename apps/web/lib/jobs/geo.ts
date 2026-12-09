import 'server-only';

import type { JobCountry } from './types';
import { fold } from './text';

/* Location parsing: which of our countries a free-text location refers to.
   Built for ATS boards, whose locations look like "San Francisco, CA",
   "Remote - US", "Toronto, Ontario, Canada" or "London; New York, NY". */

export const COUNTRY_NAME: Record<JobCountry, string> = {
  us: 'United States', ca: 'Canada', gb: 'United Kingdom', it: 'Italy', de: 'Germany', fr: 'France',
  es: 'Spain', nl: 'Netherlands', ie: 'Ireland', ch: 'Switzerland', at: 'Austria', be: 'Belgium',
  pl: 'Poland', au: 'Australia',
};

export const CURRENCY_BY_COUNTRY: Record<JobCountry, string> = {
  us: 'USD', ca: 'CAD', gb: 'GBP', it: 'EUR', de: 'EUR', fr: 'EUR', es: 'EUR', nl: 'EUR', ie: 'EUR',
  ch: 'CHF', at: 'EUR', be: 'EUR', pl: 'PLN', au: 'AUD',
};

export function currencyFor(country: string): string {
  return CURRENCY_BY_COUNTRY[country as JobCountry] ?? 'USD';
}

export const US_STATES: Record<string, string> = {
  AL: 'alabama', AK: 'alaska', AZ: 'arizona', AR: 'arkansas', CA: 'california', CO: 'colorado',
  CT: 'connecticut', DE: 'delaware', DC: 'district of columbia', FL: 'florida', GA: 'georgia', HI: 'hawaii',
  ID: 'idaho', IL: 'illinois', IN: 'indiana', IA: 'iowa', KS: 'kansas', KY: 'kentucky', LA: 'louisiana',
  ME: 'maine', MD: 'maryland', MA: 'massachusetts', MI: 'michigan', MN: 'minnesota', MS: 'mississippi',
  MO: 'missouri', MT: 'montana', NE: 'nebraska', NV: 'nevada', NH: 'new hampshire', NJ: 'new jersey',
  NM: 'new mexico', NY: 'new york', NC: 'north carolina', ND: 'north dakota', OH: 'ohio', OK: 'oklahoma',
  OR: 'oregon', PA: 'pennsylvania', RI: 'rhode island', SC: 'south carolina', SD: 'south dakota',
  TN: 'tennessee', TX: 'texas', UT: 'utah', VT: 'vermont', VA: 'virginia', WA: 'washington',
  WV: 'west virginia', WI: 'wisconsin', WY: 'wyoming', PR: 'puerto rico',
};

export const CA_PROVINCES: Record<string, string> = {
  AB: 'alberta', BC: 'british columbia', MB: 'manitoba', NB: 'new brunswick', NL: 'newfoundland',
  NS: 'nova scotia', NT: 'northwest territories', NU: 'nunavut', ON: 'ontario', PE: 'prince edward island',
  QC: 'quebec', SK: 'saskatchewan', YT: 'yukon',
};

// State/province names that are unambiguous enough to match on their own.
const US_STATE_NAMES = Object.values(US_STATES).filter((n) => n !== 'georgia' && n !== 'washington');
const CA_PROVINCE_NAMES = [...Object.values(CA_PROVINCES), 'newfoundland and labrador'];

const CITY_HINTS: Record<JobCountry, string[]> = {
  us: [
    'new york city', 'nyc', 'san francisco', 'bay area', 'silicon valley', 'los angeles', 'seattle', 'austin',
    'boston', 'chicago', 'denver', 'atlanta', 'miami', 'dallas', 'houston', 'phoenix', 'philadelphia',
    'san diego', 'san jose', 'palo alto', 'mountain view', 'menlo park', 'sunnyvale', 'washington dc',
    'washington, d.c.', 'portland, or', 'salt lake city', 'pittsburgh', 'minneapolis', 'nashville', 'detroit',
    'brooklyn', 'hawthorne', 'redmond', 'cambridge, ma', 'raleigh', 'charlotte', 'tempe', 'las vegas',
  ],
  ca: [
    'toronto', 'vancouver', 'montreal', 'ottawa', 'calgary', 'edmonton', 'waterloo', 'kitchener', 'winnipeg',
    'halifax', 'victoria, bc', 'mississauga', 'markham', 'quebec city', 'gatineau', 'hamilton, on', 'regina',
    'saskatoon', 'burnaby', 'surrey, bc', 'laval', 'london, on', 'london, ontario',
  ],
  gb: ['united kingdom', 'england', 'scotland', 'wales', 'london', 'manchester', 'edinburgh', 'glasgow', 'bristol', 'birmingham', 'leeds', 'cambridge, uk'],
  ie: ['ireland', 'dublin', 'cork', 'galway'],
  de: ['germany', 'deutschland', 'berlin', 'munich', 'munchen', 'hamburg', 'frankfurt', 'cologne', 'koln', 'stuttgart', 'dusseldorf'],
  fr: ['france', 'paris', 'lyon', 'marseille', 'toulouse', 'nantes', 'lille', 'bordeaux'],
  es: ['spain', 'espana', 'madrid', 'barcelona', 'valencia', 'sevilla', 'malaga'],
  it: ['italy', 'italia', 'milan', 'milano', 'rome', 'roma', 'turin', 'torino', 'naples', 'napoli', 'bologna', 'florence', 'firenze'],
  nl: ['netherlands', 'nederland', 'amsterdam', 'rotterdam', 'utrecht', 'the hague', 'eindhoven'],
  ch: ['switzerland', 'schweiz', 'suisse', 'zurich', 'geneva', 'geneve', 'basel', 'lausanne', 'bern'],
  at: ['austria', 'osterreich', 'vienna', 'wien', 'graz', 'linz', 'salzburg'],
  be: ['belgium', 'belgique', 'belgie', 'brussels', 'bruxelles', 'antwerp', 'ghent', 'gent'],
  pl: ['poland', 'polska', 'warsaw', 'warszawa', 'krakow', 'wroclaw', 'gdansk', 'poznan'],
  au: ['australia', 'sydney', 'melbourne', 'brisbane', 'perth', 'adelaide', 'canberra'],
};

function hasWord(h: string, w: string): boolean {
  const i = h.indexOf(w);
  if (i < 0) return false;
  const before = i === 0 ? ' ' : h[i - 1]!;
  const after = h[i + w.length] ?? ' ';
  return !/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after);
}

function detectSegment(seg: string): JobCountry[] {
  const raw = seg.trim();
  if (!raw) return [];
  const h = fold(raw);
  const out = new Set<JobCountry>();

  // Explicit country words first.
  if (/\b(united states|usa|u\.s\.a?\.?)(?![a-z])/.test(h) || /(^|[^A-Za-z])(US|USA)([^A-Za-z]|$)/.test(raw)) out.add('us');
  if (/\bcanad[ae]\b/.test(h) || /(^|[^A-Za-z])CAN([^A-Za-z]|$)/.test(raw)) out.add('ca');
  if (/\b(uk|u\.k\.|gb|great britain)\b/.test(h)) out.add('gb');

  // ", ON" / ", CA" style region codes (upper case only).
  for (const m of raw.matchAll(/(?:,|\(|-)\s*([A-Z]{2})\b/g)) {
    const code = m[1]!;
    if (code in CA_PROVINCES && code !== 'CA') out.add('ca');
    else if (code in US_STATES) out.add('us');
  }
  if (CA_PROVINCE_NAMES.some((n) => hasWord(h, n))) out.add('ca');
  if (US_STATE_NAMES.some((n) => hasWord(h, n))) out.add('us');
  if (/\bwashington,? (dc|d\.c\.)/.test(h)) out.add('us');

  for (const [cc, hints] of Object.entries(CITY_HINTS) as [JobCountry, string[]][]) {
    if (hints.some((n) => hasWord(h, n))) out.add(cc);
  }
  // "London, ON" is Canadian, not British.
  if (out.has('gb') && out.has('ca') && /london,? (on|ontario)/.test(h)) out.delete('gb');
  return [...out];
}

/** All of our countries a location string mentions (several for multi-city posts). */
export function detectCountries(location: string): JobCountry[] {
  const out = new Set<JobCountry>();
  for (const seg of location.split(/;|\||\/| or |\n/)) for (const c of detectSegment(seg)) out.add(c);
  return [...out];
}

const FOREIGN = new RegExp(
  '\\b(' +
    [
      'india', 'bangalore', 'bengaluru', 'hyderabad', 'pune', 'mumbai', 'delhi', 'gurgaon', 'gurugram', 'chennai', 'noida',
      'singapore', 'japan', 'tokyo', 'china', 'beijing', 'shanghai', 'shenzhen', 'hong kong', 'taiwan', 'taipei', 'korea', 'seoul',
      'brazil', 'brasil', 'sao paulo', 'mexico', 'guadalajara', 'argentina', 'buenos aires', 'colombia', 'bogota', 'medellin', 'chile',
      'santiago', 'peru', 'lima', 'uruguay', 'montevideo', 'costa rica', 'israel', 'tel aviv', 'philippines', 'manila', 'indonesia',
      'jakarta', 'vietnam', 'thailand', 'bangkok', 'malaysia', 'kuala lumpur', 'uae', 'dubai', 'abu dhabi', 'saudi', 'riyadh',
      'south africa', 'cape town', 'johannesburg', 'nigeria', 'lagos', 'kenya', 'nairobi', 'egypt', 'cairo', 'new zealand', 'auckland',
      'sweden', 'stockholm', 'denmark', 'copenhagen', 'norway', 'oslo', 'finland', 'helsinki', 'portugal', 'lisbon', 'porto',
      'czech', 'prague', 'romania', 'bucharest', 'hungary', 'budapest', 'greece', 'athens', 'turkey', 'istanbul', 'ukraine', 'kyiv',
      'estonia', 'tallinn', 'lithuania', 'vilnius', 'latvia', 'riga', 'serbia', 'belgrade', 'croatia', 'zagreb', 'bulgaria', 'sofia',
      'apac', 'emea', 'latam',
    ].join('|') +
    ')\\b',
);

/** Mentions a place outside the countries we serve (India, Singapore, LATAM...). */
export function isForeignLocation(location: string): boolean {
  return FOREIGN.test(fold(location)) || /(^|[^A-Za-z])IN-[A-Z]/.test(location);
}

export function isRemoteLocation(location: string): boolean {
  return /\b(remote|anywhere|distributed|work from home|wfh|telecommute|home[- ]based)\b/i.test(location);
}

/** Country code from a country name or ISO code (any case); '' when not one of ours. */
export function countryCode(nameOrCode: string | null | undefined): JobCountry | '' {
  if (!nameOrCode) return '';
  const h = fold(nameOrCode).trim();
  const aliases: Record<string, JobCountry> = {
    us: 'us', usa: 'us', 'united states': 'us', 'united states of america': 'us', ca: 'ca', can: 'ca', canada: 'ca',
    gb: 'gb', uk: 'gb', 'united kingdom': 'gb', 'great britain': 'gb', england: 'gb', it: 'it', italy: 'it',
    italia: 'it', de: 'de', germany: 'de', deutschland: 'de', fr: 'fr', france: 'fr', es: 'es', spain: 'es',
    nl: 'nl', netherlands: 'nl', 'the netherlands': 'nl', ie: 'ie', ireland: 'ie', ch: 'ch', switzerland: 'ch',
    at: 'at', austria: 'at', be: 'be', belgium: 'be', pl: 'pl', poland: 'pl', au: 'au', australia: 'au',
  };
  return aliases[h] ?? '';
}

/** Does a job location satisfy the user's "where" (city, state, province)? */
export function whereMatches(location: string, where: string): boolean {
  const w = fold(where).trim();
  if (!w) return true;
  const loc = fold(location);
  const city = w.split(',')[0]!.trim();
  if (city && loc.includes(city)) return true;
  // A state/province name or code typed by the user.
  for (const table of [US_STATES, CA_PROVINCES]) {
    for (const [code, name] of Object.entries(table)) {
      if (w === name || w === code.toLowerCase()) {
        if (loc.includes(name)) return true;
        if (new RegExp(`(,|\\(|-)\\s*${code}\\b`).test(location)) return true;
      }
    }
  }
  return false;
}
