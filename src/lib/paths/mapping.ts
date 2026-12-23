import { parseDavPathname, type DavPath } from './parse';

/** WebDAV 路徑 → R2 key（R2 key 沒有前導 `/`）。 */
export function toR2Key(path: DavPath): string {
  return path.path.replace(/^\//, '');
}

/** R2 key 所屬目錄的 key 前綴（結尾含 `/`）。 */
export function parentDirKey(key: string): string {
  const trimmed = key.endsWith('/') ? key.slice(0, -1) : key;
  const index = trimmed.lastIndexOf('/');
  return index < 0 ? '' : trimmed.slice(0, index + 1);
}

/** `MOVE` 的 `Destination` 標頭可能是絕對 URL 或路徑，兩者都要能安全解析。 */
export function parseDestinationPath(destination: string): DavPath {
  const trimmed = destination.trim();
  const pathname = trimmed.includes('://')
    ? new URL(trimmed).pathname
    : trimmed;
  return parseDavPathname(pathname);
}
