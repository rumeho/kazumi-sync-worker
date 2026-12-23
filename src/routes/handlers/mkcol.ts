import { knownDirectories, listingCache } from '../../lib/cache/registry';
import { davResponse } from '../../lib/http';
import { parentDirKey, toR2Key } from '../../lib/paths/mapping';
import { putObject } from '../../lib/r2/objects';
import type { Env } from '../../types';
import type { DavPath } from '../../lib/paths/parse';

export async function handleMkcol(env: Env, path: DavPath): Promise<Response> {
  if (!path.isCollection) {
    return davResponse(405, 'MKCOL requires a collection path');
  }

  const key = toR2Key(path);
  if (!knownDirectories.get(key)) {
    await putObject(
      env.SYNC_BUCKET,
      key,
      new ArrayBuffer(0),
      'httpd/unix-directory',
    );
    knownDirectories.set(key, true);
  }
  listingCache.delete(parentDirKey(key));

  return davResponse(201, null);
}
