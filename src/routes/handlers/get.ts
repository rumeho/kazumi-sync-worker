import { davResponse } from '../../lib/http';
import { toR2Key } from '../../lib/paths/mapping';
import { getObject } from '../../lib/r2/objects';
import type { Env } from '../../types';
import type { DavPath } from '../../lib/paths/parse';

export async function handleGet(env: Env, path: DavPath): Promise<Response> {
  const object = await getObject(env.SYNC_BUCKET, toR2Key(path));
  if (!object) {
    return davResponse(404, 'Not Found');
  }

  return new Response(object.body, {
    status: 200,
    headers: {
      'Content-Type':
        object.httpMetadata?.contentType ?? 'application/octet-stream',
      'Content-Length': String(object.size),
      ETag: object.httpEtag,
      'Last-Modified': object.uploaded.toUTCString(),
    },
  });
}
