import { listingCache } from '../../lib/cache/registry';
import { davResponse } from '../../lib/http';
import { parentDirKey, toR2Key } from '../../lib/paths/mapping';
import { putObject } from '../../lib/r2/objects';
import type { Env } from '../../types';
import type { DavPath } from '../../lib/paths/parse';

const MAX_UPLOAD_BYTES = 32 * 1024 * 1024;

export async function handlePut(
  env: Env,
  request: Request,
  path: DavPath,
): Promise<Response> {
  if (path.isCollection) {
    return davResponse(405, 'Cannot PUT to a collection');
  }

  const declaredLength = Number(request.headers.get('content-length') ?? '');
  if (Number.isFinite(declaredLength) && declaredLength > MAX_UPLOAD_BYTES) {
    return davResponse(413, 'Payload Too Large');
  }

  const body = await request.arrayBuffer();
  if (body.byteLength > MAX_UPLOAD_BYTES) {
    return davResponse(413, 'Payload Too Large');
  }

  const key = toR2Key(path);
  await putObject(
    env.SYNC_BUCKET,
    key,
    body,
    request.headers.get('content-type') ?? 'application/octet-stream',
  );
  listingCache.delete(parentDirKey(key));

  return davResponse(201, null);
}
