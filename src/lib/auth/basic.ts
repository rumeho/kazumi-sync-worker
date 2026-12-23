import { constantTimeEqual } from './constant-time';
import { hexToBytes, sha256Hex } from './hash';
import type { Env } from '../../types';

export async function verifyBasicAuth(
  header: string | null,
  env: Env,
): Promise<boolean> {
  const expectedUser = env.DAV_USERNAME;
  const expectedPassword = env.DAV_PASSWORD;
  if (!header || !expectedUser || !expectedPassword) {
    return false;
  }

  const separator = header.indexOf(' ');
  if (separator < 0 || header.slice(0, separator).toLowerCase() !== 'basic') {
    return false;
  }

  let decoded: string;
  try {
    const binary = atob(header.slice(separator + 1).trim());
    decoded = new TextDecoder().decode(
      Uint8Array.from(binary, (char) => char.charCodeAt(0)),
    );
  } catch {
    return false;
  }

  const colon = decoded.indexOf(':');
  if (colon < 0) {
    return false;
  }

  const [givenUser, wantUser, givenPassword, wantPassword] = await Promise.all([
    sha256Hex(decoded.slice(0, colon)),
    sha256Hex(expectedUser),
    sha256Hex(decoded.slice(colon + 1)),
    sha256Hex(expectedPassword),
  ]);

  const userMatches = constantTimeEqual(
    hexToBytes(givenUser),
    hexToBytes(wantUser),
  );
  const passwordMatches = constantTimeEqual(
    hexToBytes(givenPassword),
    hexToBytes(wantPassword),
  );

  // 兩組比較都用算術合併，避免短路讓耗時不一致。
  return (userMatches ? 1 : 0) + (passwordMatches ? 1 : 0) === 2;
}
