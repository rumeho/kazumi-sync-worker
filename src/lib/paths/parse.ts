export interface DavPath {
  /** 正規化後的路徑，永遠以 `/` 開頭；集合（目錄）以 `/` 結尾。 */
  path: string;
  isCollection: boolean;
}

export class DavPathError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'DavPathError';
  }
}

const ALLOWED_ROOT = '/kazumiSync';

function hasControlCharacters(value: string): boolean {
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function parseDavPath(url: URL): DavPath {
  return parseDavPathname(url.pathname);
}

export function parseDavPathname(rawPathname: string): DavPath {
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawPathname);
  } catch {
    throw new DavPathError(400, 'Malformed path encoding');
  }

  if (hasControlCharacters(decoded)) {
    throw new DavPathError(400, 'Illegal characters in path');
  }

  const isCollection = decoded.endsWith('/');
  const rawSegments = decoded.split('/');
  if (rawSegments[0] !== '') {
    throw new DavPathError(400, 'Path must be absolute');
  }
  const segments = isCollection
    ? rawSegments.slice(1, -1)
    : rawSegments.slice(1);

  if (segments.some((segment) => segment.length === 0)) {
    throw new DavPathError(400, 'Empty path segment');
  }
  if (segments.some((segment) => segment === '.' || segment === '..')) {
    throw new DavPathError(400, 'Illegal path segment');
  }

  const path =
    segments.length === 0
      ? '/'
      : `/${segments.join('/')}${isCollection ? '/' : ''}`;

  if (
    path !== '/' &&
    path !== ALLOWED_ROOT &&
    !path.startsWith(`${ALLOWED_ROOT}/`)
  ) {
    throw new DavPathError(403, 'Path is outside of the allowed namespace');
  }

  return { path, isCollection };
}
