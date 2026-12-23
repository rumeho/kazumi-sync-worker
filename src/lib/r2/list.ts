import { toCollectionEntry, toDavEntry, type DavEntry } from '../dav/entry';

export interface ListResult {
  /** 目錄自身；null 表示該目錄不存在。 */
  self: DavEntry | null;
  /** 直屬子項（檔案與目錄，已去重）。 */
  entries: DavEntry[];
}

const MAX_LIST_PAGES = 5;

/**
 * R2 是扁平 keyspace，因此用「單次 list + 由 key 前綴合成」取得目錄內容，
 * 避免為了組出多層目錄而反覆呼叫 list。
 */
export async function listDirectory(
  bucket: R2Bucket,
  prefix: string,
): Promise<ListResult> {
  const objects: R2Object[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < MAX_LIST_PAGES; page += 1) {
    const listed = await bucket.list({ prefix, cursor, limit: 1000 });
    objects.push(...listed.objects);
    if (!listed.truncated) {
      break;
    }
    cursor = listed.cursor;
  }

  const selfPath = `/${prefix}`;
  let self: DavEntry | null = null;
  const childDirectories = new Map<string, DavEntry>();
  const childFiles: DavEntry[] = [];

  for (const object of objects) {
    if (object.key === prefix) {
      self = toDavEntry(object, selfPath);
      continue;
    }

    const remainder = object.key.slice(prefix.length);
    if (remainder.length === 0) {
      continue;
    }

    const separator = remainder.indexOf('/');
    if (separator < 0) {
      childFiles.push(toDavEntry(object, `${selfPath}${remainder}`));
      continue;
    }

    const name = remainder.slice(0, separator);
    if (!childDirectories.has(name)) {
      childDirectories.set(
        name,
        toCollectionEntry(`${selfPath}${name}/`, object.uploaded),
      );
    }
  }

  if (!self) {
    // 沒有 marker 物件時，只要底下有內容仍視為目錄存在（空目錄才會是 null）。
    self = objects.length > 0 ? toCollectionEntry(selfPath, new Date(0)) : null;
  }

  const entries = [...childDirectories.values(), ...childFiles];
  return { self, entries };
}
