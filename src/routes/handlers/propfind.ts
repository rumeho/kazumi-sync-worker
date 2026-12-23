import { listingCache } from '../../lib/cache/registry';
import { buildMultistatus } from '../../lib/dav/multistatus';
import { davResponse } from '../../lib/http';
import { toR2Key } from '../../lib/paths/mapping';
import { listDirectory } from '../../lib/r2/list';
import type { Env } from '../../types';
import type { DavPath } from '../../lib/paths/parse';

export async function handlePropfind(
  env: Env,
  path: DavPath,
): Promise<Response> {
  // 客戶端一律以結尾斜線列出目錄；補上斜線才能正確合成子項。
  const collection: DavPath = path.isCollection
    ? path
    : { path: `${path.path}/`, isCollection: true };
  const prefix = toR2Key(collection);
  let listing = listingCache.get(prefix);
  if (!listing) {
    listing = await listDirectory(env.SYNC_BUCKET, prefix);
    listingCache.set(prefix, listing);
  }

  if (!listing.self) {
    return davResponse(404, 'Not Found');
  }

  return davResponse(207, buildMultistatus(listing.self, listing.entries), {
    'Content-Type': 'application/xml; charset=utf-8',
  });
}
