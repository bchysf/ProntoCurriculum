'use client';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

/** JSON fetch against our own route handlers. Throws ApiError on non-2xx. */
export async function api<T>(path: string, init?: Omit<RequestInit, 'body'> & { json?: unknown }): Promise<T> {
  const { json, headers, ...rest } = init ?? {};
  const res = await fetch(path, {
    ...rest,
    headers: { ...(json !== undefined ? { 'content-type': 'application/json' } : {}), ...headers },
    body: json !== undefined ? JSON.stringify(json) : undefined,
    cache: 'no-store',
  });
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    throw new ApiError(res.status, j.error ?? 'HTTP_' + res.status, friendly(res.status, j.error, j.message));
  }
  return (await res.json()) as T;
}

function friendly(status: number, code?: string, message?: string) {
  if (status === 401) return 'Sessione scaduta. Accedi di nuovo.';
  if (status === 429) return 'Troppe richieste in poco tempo. Riprova tra qualche minuto.';
  if (code === 'LIMIT' && message) return message;
  if (status >= 500) return 'Il servizio non risponde. Riprova tra poco.';
  return message && !/[:;]/.test(message) ? message : 'Richiesta non valida.';
}
