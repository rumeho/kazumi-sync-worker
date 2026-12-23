import { listingCache } from '../../lib/cache/registry';
import { davResponse } from '../../lib/http';
import {
  parentDirKey,
  parseDestinationPath,
  toR2Key,
} from '../../lib/paths/mapping';
import { listDirectory } from '../../lib/r2/list';
import { moveObject } from '../../lib/r2/move';
import type { Env } from '../../types';
import { DavPathError, type DavPath } from '../../lib/paths/parse';

export async function handleMove(
  env: Env,
  request: Request,
  path: DavPath,
): Promise<Response> {
  const destination = request.headers.get('destination');
  if (!destination) {
    return davResponse(400, 'Missing Destination header');
  }

  let target: DavPath;
  try {
    target = parseDestinationPath(destination);
  } catch (error) {
    if (error instanceof DavPathError) {
      return davResponse(error.status, error.message);
    }
    throw error;
  }

  if (path.isCollection || target.isCollection) {
    return davResponse(400, 'MOVE is only supported for files');
  }

  const overwrite =
    (request.headers.get('overwrite') ?? 'T').toUpperCase() !== 'F';
  const fromKey = toR2Key(path);
  const toKey = toR2Key(target);
  if (fromKey === toKey) {
    return davResponse(204, null);
  }

  if (!overwrite && (await destinationExists(env, toKey))) {
    return davResponse(412, 'Destination already exists');
  }

  const moved = await moveObject(env.SYNC_BUCKET, fromKey, toKey);
  if (!moved) {
    return davResponse(404, 'Source not found');
  }

  listingCache.delete(parentDirKey(fromKey));
  listingCache.delete(parentDirKey(toKey));
  return davResponse(201, null);
}

/** 目的地存在與否可由父目錄清單得知，避免額外呼叫 head()。 */
async function destinationExists(env: Env, key: string): Promise<boolean> {
  const parent = parentDirKey(key);
  let listing = listingCache.get(parent);
  if (!listing) {
    listing = await listDirectory(env.SYNC_BUCKET, parent);
    listingCache.set(parent, listing);
  }
  const name = key.slice(parent.length);
  return listing.entries.some((entry) => entry.displayName === name);
}
