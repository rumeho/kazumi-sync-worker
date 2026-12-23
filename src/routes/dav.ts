import { davResponse, isDavMethod } from '../lib/http';
import { DavPathError, parseDavPath, type DavPath } from '../lib/paths/parse';
import { handleDelete } from './handlers/delete';
import { handleGet } from './handlers/get';
import { handleMkcol } from './handlers/mkcol';
import { handleMove } from './handlers/move';
import { handleOptions } from './handlers/options';
import { handlePropfind } from './handlers/propfind';
import { handlePut } from './handlers/put';
import type { Env } from '../types';

export async function handleDavRequest(
  request: Request,
  url: URL,
  env: Env,
): Promise<Response> {
  const method = request.method.toUpperCase();
  if (!isDavMethod(method)) {
    return davResponse(405, 'Method Not Allowed');
  }

  if (method === 'OPTIONS') {
    return handleOptions();
  }

  let path: DavPath;
  try {
    path = parseDavPath(url);
  } catch (error) {
    if (error instanceof DavPathError) {
      return davResponse(error.status, error.message);
    }
    throw error;
  }

  switch (method) {
    case 'PROPFIND':
      return handlePropfind(env, path);
    case 'GET':
      return handleGet(env, path);
    case 'PUT':
      return handlePut(env, request, path);
    case 'DELETE':
      return handleDelete(env, path);
    case 'MKCOL':
      return handleMkcol(env, path);
    case 'MOVE':
      return handleMove(env, request, path);
    default:
      return davResponse(405, 'Method Not Allowed');
  }
}
