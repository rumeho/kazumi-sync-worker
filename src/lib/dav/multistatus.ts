import { toCollectionEntry, toDavEntry, type DavEntry } from './entry';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderResponse(entry: DavEntry): string {
  const resourceType = entry.isCollection ? '<D:collection/>' : '';
  return [
    '<D:response>',
    `<D:href>${escapeXml(entry.href)}</D:href>`,
    '<D:propstat>',
    '<D:prop>',
    `<D:displayname>${escapeXml(entry.displayName)}</D:displayname>`,
    `<D:resourcetype>${resourceType}</D:resourcetype>`,
    `<D:getcontentlength>${entry.size}</D:getcontentlength>`,
    `<D:getcontenttype>${escapeXml(entry.contentType)}</D:getcontenttype>`,
    `<D:getetag>${escapeXml(entry.etag)}</D:getetag>`,
    `<D:getlastmodified>${entry.lastModified.toUTCString()}</D:getlastmodified>`,
    '</D:prop>',
    '<D:status>HTTP/1.1 200 OK</D:status>',
    '</D:propstat>',
    '</D:response>',
  ].join('');
}

/**
 * 客戶端 `webdav_client` 會把第一個 response 當成「自己」，
 * 若不是 collection 就會直接丟出 xml parse error，因此 self 必須排在最前。
 */
export function buildMultistatus(self: DavEntry, entries: DavEntry[]): string {
  const responses = [renderResponse(self), ...entries.map(renderResponse)];
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<D:multistatus xmlns:D="DAV:">',
    ...responses,
    '</D:multistatus>',
  ].join('');
}

export { toCollectionEntry, toDavEntry };
