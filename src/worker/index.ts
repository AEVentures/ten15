import { Hono } from 'hono';
import { registerAdminRoutes } from './routes-admin';
import { registerMemberRoutes } from './routes-member';
import { jsonError, type WorkerEnv } from './http';

const app = new Hono<{ Bindings: WorkerEnv }>();

app.use('*', async (c, next) => {
  const contentLength = Number.parseInt(c.req.header('content-length') ?? '0', 10);
  if (Number.isFinite(contentLength) && contentLength > 32_768) {
    return jsonError(c, 413, 'request_too_large', 'Request body is too large.');
  }

  const origin = c.req.header('origin');
  if (origin && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(c.req.method)) {
    const requestHost = new URL(c.req.url).host;
    const originHost = new URL(origin).host;
    if (originHost !== requestHost) {
      return jsonError(c, 403, 'origin_forbidden', 'Cross-origin writes are not allowed.');
    }
  }

  await next();

  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  c.header(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
  );
  if (new URL(c.req.url).protocol === 'https:') {
    c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
});

app.get('/api/health', (c) => c.json({ ok: true, service: 'ten15-app', timestamp: new Date().toISOString() }));

registerMemberRoutes(app);
registerAdminRoutes(app);

app.notFound((c) => {
  if (c.req.path.startsWith('/api/')) {
    return jsonError(c, 404, 'not_found', 'API route not found.');
  }
  return c.env.ASSETS.fetch(c.req.raw);
});

app.onError((error, c) => {
  console.error(JSON.stringify({
    level: 'error',
    message: 'unhandled_worker_error',
    path: c.req.path,
    error: error.message
  }));
  return jsonError(c, 500, 'internal_error', 'Something went wrong. Please try again.');
});

export default app;
