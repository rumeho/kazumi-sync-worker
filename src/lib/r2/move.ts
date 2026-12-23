/**
 * R2 的 Workers binding 沒有 copy / rename API，
 * 只能用 get → put → delete 實作搬移。
 */
export async function moveObject(
  bucket: R2Bucket,
  fromKey: string,
  toKey: string,
): Promise<boolean> {
  if (fromKey === toKey) {
    return true;
  }

  const object = await bucket.get(fromKey);
  if (!object || !('body' in object)) {
    return false;
  }

  await bucket.put(
    toKey,
    object.body.pipeThrough(new FixedLengthStream(object.size)),
    {
      httpMetadata: object.httpMetadata,
      customMetadata: object.customMetadata,
    },
  );
  await bucket.delete(fromKey);
  return true;
}
