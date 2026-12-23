import { TtlCache } from './ttl-cache';
import type { ListResult } from '../r2/list';

/** 目錄清單快取：同一 isolate 內重複 PROPFIND 可省下一次 R2 list。 */
export const listingCache = new TtlCache<ListResult>(10_000, 128);

/** 已知目錄快取：讓重複 MKCOL 不必再寫一次 marker 物件。 */
export const knownDirectories = new TtlCache<boolean>(60_000, 128);
