import 'server-only';
import { HttpError } from '@/lib/api';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);

export type IdParams = { params: Promise<{ id: string }> };

/** Resolves the `[id]` segment. A malformed id is indistinguishable from a
 *  row that does not exist (or belongs to someone else): 404. */
export async function idParam(params: Promise<{ id: string }>) {
  const { id } = await params;
  if (!isUuid(id)) throw new HttpError(404, 'NOT_FOUND');
  return id;
}
