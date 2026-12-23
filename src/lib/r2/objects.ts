export async function getObject(
  bucket: R2Bucket,
  key: string,
): Promise<R2ObjectBody | null> {
  const object = await bucket.get(key);
  if (!object || !('body' in object)) {
    return null;
  }
  return object;
}

export async function putObject(
  bucket: R2Bucket,
  key: string,
  body: ArrayBuffer,
  contentType: string,
): Promise<void> {
  await bucket.put(key, body, {
    httpMetadata: { contentType },
  });
}

export async function deleteObject(
  bucket: R2Bucket,
  key: string,
): Promise<void> {
  await bucket.delete(key);
}
