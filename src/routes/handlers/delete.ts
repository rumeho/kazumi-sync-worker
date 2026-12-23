import { listingCache } from '../../lib/cache/registry';
import { davResponse } from '../../lib/http';
import { parentDirKey, toR2Key } from '../../lib/paths/mapping';
import { deleteObject } from '../../lib/r2/objects';
import type { Env } from '../../types';
import type { DavPath } from '../../lib/paths/parse';

export async function handleDelete(env: Env, path: DavPath): Promise<Response> {
  const key = toR2Key(path);
  await deleteObject(env.SYNC_BUCKET, key);
  listingCache.delete(parentDirKey(key));
  return davResponse(204, null);
}
