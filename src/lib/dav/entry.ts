export interface DavEntry {
  /** 已 percent-encode 的 WebDAV 路徑。 */
  href: string;
  displayName: string;
  isCollection: boolean;
  size: number;
  contentType: string;
  etag: string;
  lastModified: Date;
}

export function encodeDavPath(path: string): string {
  return path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

export function toDavEntry(object: R2Object, path: string): DavEntry {
  const isCollection = path.endsWith('/');
  return {
    href: encodeDavPath(path),
    displayName: displayNameOf(path),
    isCollection,
    size: isCollection ? 0 : object.size,
    contentType:
      object.httpMetadata?.contentType ??
      (isCollection ? 'httpd/unix-directory' : 'application/octet-stream'),
    etag: object.httpEtag,
    lastModified: object.uploaded,
  };
}

/** 沒有 marker 物件時（例如僅由子物件推導出的目錄）也要能描述自身。 */
export function toCollectionEntry(path: string, lastModified: Date): DavEntry {
  return {
    href: encodeDavPath(path),
    displayName: displayNameOf(path),
    isCollection: true,
    size: 0,
    contentType: 'httpd/unix-directory',
    etag: '',
    lastModified,
  };
}

function displayNameOf(path: string): string {
  const trimmed = path.endsWith('/') ? path.slice(0, -1) : path;
  if (trimmed.length === 0) {
    return '/';
  }
  const index = trimmed.lastIndexOf('/');
  return index < 0 ? trimmed : trimmed.slice(index + 1);
}
