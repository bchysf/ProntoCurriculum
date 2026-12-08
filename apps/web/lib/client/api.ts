'use client';

import { localeOfPath, type Locale } from '@/lib/i18n/config';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

/** Locale of the page we are on. Not a hook, so it reads the URL. */
export const pageLocale = (): Locale => (typeof window === 'undefined' ? 'it' : localeOfPath(window.location.pathname));

/** JSON fetch against our own route handlers. Throws ApiError on non-2xx,
 *  with a message in the page's language. */
export async function api<T>(path: string, init?: Omit<RequestInit, 'body'> & { json?: unknown }): Promise<T> {
  const { json, headers, ...rest } = init ?? {};
  let res: Response;
  try {
    res = await fetch(path, {
      ...rest,
      headers: { ...(json !== undefined ? { 'content-type': 'application/json' } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : undefined,
      cache: 'no-store',
    });
  } catch (e) {
    // Aborts stay aborts; anything else here is the network.
    if ((e as Error)?.name === 'AbortError') throw e;
    throw new ApiError(0, 'NETWORK', MESSAGES[pageLocale()].network);
  }
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    throw new ApiError(res.status, j.error ?? 'HTTP_' + res.status, friendly(res.status, j.error, j.message));
  }
  return (await res.json()) as T;
}

const MESSAGES = {
  it: {
    auth: 'Sessione scaduta. Accedi di nuovo.',
    rate: 'Troppe richieste in poco tempo. Riprova tra qualche minuto.',
    limit: 'Hai raggiunto il numero massimo di CV. Eliminane uno per crearne un altro.',
    photo: 'La foto è troppo pesante. Usa un’immagine più piccola.',
    large: 'Il documento è troppo lungo per essere salvato.',
    text: 'Un campo contiene troppo testo.',
    payment: 'Per scaricare questo CV serve un credito.',
    down: 'Il servizio non risponde. Riprova tra poco.',
    invalid: 'Richiesta non valida.',
    network: 'Connessione assente o instabile. Controlla la rete e riprova.',
    notFound: 'Non trovato: potrebbe essere stato eliminato.',
  },
  en: {
    auth: 'Your session has expired. Please sign in again.',
    rate: 'Too many requests in a short time. Try again in a few minutes.',
    limit: 'You have reached the maximum number of CVs. Delete one to create another.',
    photo: 'The photo is too large. Use a smaller image.',
    large: 'The document is too long to save.',
    text: 'One of the fields has too much text.',
    payment: 'Downloading this CV needs a credit.',
    down: 'The service is not responding. Try again shortly.',
    invalid: 'Invalid request.',
    network: 'No connection, or a patchy one. Check your network and try again.',
    notFound: 'Not found: it may have been deleted.',
  },
} as const;

/* Server errors carry a stable code and, often, an Italian message. On the
   English site every known code gets its own text here; the Italian site
   keeps the server's wording, which is often more specific (it can name a
   limit or a status code). */
const EN_BY_CODE: Record<string, string> = {
  AUTH_REQUIRED: MESSAGES.en.auth,
  RATE_LIMITED: MESSAGES.en.rate,
  NEEDS_PAYMENT: MESSAGES.en.payment,
  NOT_FOUND: MESSAGES.en.notFound,
  LIMIT: MESSAGES.en.limit,
  CONFLICT: 'This was changed in another tab.',
  PHOTO_TOO_LARGE: MESSAGES.en.photo,
  TOO_LARGE: MESSAGES.en.large,
  TEXT_TOO_LONG: MESSAGES.en.text,
  INVALID: MESSAGES.en.invalid,
  BAD_JSON: MESSAGES.en.invalid,
  EMPTY_CV: 'Your CV is still empty.',
  EMPTY_FIELD: 'The description is empty.',
  EXPERIENCE_NOT_FOUND: 'That role is no longer in the CV.',
  INVALID_URL: 'That link is not valid. Use an address starting with http:// or https://.',
  URL_NOT_ALLOWED: 'That link is not allowed.',
  DNS_FAILED: 'We could not find that website. Check the link.',
  FETCH_FAILED: 'We could not open that page. Paste the text of the job ad instead.',
  NO_TEXT: 'We could not get any text from that page. Paste the text of the job ad instead.',
  TOO_MANY_REDIRECTS: 'That page redirects too many times. Paste the text of the job ad instead.',
  NO_ESTIMATE: 'No salary data for this search. Try a broader role, or leave out the city.',
  UNAVAILABLE: 'Account deletion is not available right now.',
  DELETE_FAILED: 'We could not delete your account. Try again or get in touch.',
  BILLING_UNAVAILABLE: 'Payments are not available right now.',
  CHECKOUT_FAILED: 'We could not start the payment. Please try again.',
};

/** Codes the server sends without a readable message. */
const IT_BY_CODE: Record<string, string> = {
  NOT_FOUND: MESSAGES.it.notFound,
  BAD_JSON: MESSAGES.it.invalid,
};

function friendly(status: number, code?: string, message?: string) {
  const locale = pageLocale();
  const m = MESSAGES[locale];
  if (locale === 'en') {
    if (code && EN_BY_CODE[code]) return EN_BY_CODE[code];
    if (status === 401) return m.auth;
    if (status === 429) return m.rate;
    if (status === 402) return m.payment;
    if (status === 404) return m.notFound;
    if (status >= 500) return m.down;
    // Unknown code: the server text would be Italian, so stay generic.
    return m.invalid;
  }
  if (status === 401) return m.auth;
  if (status === 429) return m.rate;
  if (status === 402) return m.payment;
  switch (code) {
    case 'LIMIT': return m.limit;
    case 'PHOTO_TOO_LARGE': return m.photo;
    case 'TOO_LARGE': return m.large;
    case 'TEXT_TOO_LONG': return m.text;
  }
  if (code && IT_BY_CODE[code]) return IT_BY_CODE[code];
  if (status >= 500) return m.down;
  // Server messages are written in Italian; validation dumps (with ':' or ';') are not for people.
  return message && message !== code && !/[:;]/.test(message) ? message : m.invalid;
}
