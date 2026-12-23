import { davResponse } from '../../lib/http';

export function handleOptions(): Response {
  return davResponse(200, null);
}
