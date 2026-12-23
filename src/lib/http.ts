export const DAV_METHODS = [
  'OPTIONS',
  'PROPFIND',
  'GET',
  'PUT',
  'MKCOL',
  'DELETE',
  'MOVE',
] as const;

export type DavMethod = (typeof DAV_METHODS)[number];

export function isDavMethod(method: string): method is DavMethod {
  return (DAV_METHODS as readonly string[]).includes(method);
}

export function davResponse(
  status: number,
  body?: BodyInit | null,
  headers?: HeadersInit,
): Response {
  const merged = new Headers(headers);
  if (!merged.has('DAV')) {
    merged.set('DAV', '1, 2');
  }
  if (!merged.has('Allow')) {
    merged.set('Allow', DAV_METHODS.join(', '));
  }
  if (!merged.has('Content-Type') && body !== null && body !== undefined) {
    merged.set('Content-Type', 'text/plain; charset=utf-8');
  }
  return new Response(body ?? null, { status, headers: merged });
}
