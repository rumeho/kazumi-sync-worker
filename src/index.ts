import { verifyBasicAuth } from './lib/auth/basic';
import { davResponse } from './lib/http';
import { handleDavRequest } from './routes/dav';
import type { Env } from './types';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const startedAt = Date.now();
    const url = new URL(request.url);

    try {
      const authorized = await verifyBasicAuth(
        request.headers.get('authorization'),
        env,
      );
      if (!authorized) {
        return davResponse(401, 'Unauthorized', {
          'WWW-Authenticate': 'Basic realm="kazumi-sync"',
        });
      }

      return await handleDavRequest(request, url, env);
    } catch (error) {
      console.error(
        JSON.stringify({
          level: 'error',
          method: request.method,
          path: url.pathname,
          message: error instanceof Error ? error.message : String(error),
          durationMs: Date.now() - startedAt,
        }),
      );
      return davResponse(500, 'Internal Server Error');
    }
  },
} satisfies ExportedHandler<Env>;
