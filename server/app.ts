import { Hono, type Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { ZodError } from 'zod';
import type { AppDeps, HonoEnv } from './lib/context';
import { clientIp } from './lib/context';
import { ApiError } from './lib/errors';
import { loadUserFromSession, readSessionToken, usedCookieAuth } from './lib/guards';
import { authRoutes } from './routes/auth';
import { catalogRoutes } from './routes/catalog';
import { productRoutes } from './routes/products';
import { socialRoutes } from './routes/social';
import { orderRoutes } from './routes/orders';
import { sellerRoutes } from './routes/seller';
import { adminRoutes } from './routes/admin';
import { uploadRoutes } from './routes/uploads';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function createApp(deps: AppDeps) {
  const app = new Hono<HonoEnv>();

  app.use('*', async (c, next) => {
    c.set('deps', deps);
    c.set('ip', clientIp(c));
    await next();
  });

  // Security headers (no frame-blocking: the app is embedded in the Arena preview).
  app.use('*', async (c, next) => {
    await next();
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    c.header('X-XSS-Protection', '0');
    c.header(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=()',
    );
    if (deps.config.isProduction) {
      c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
  });

  // Authentication + CSRF origin validation for API routes.
  app.use('/api/*', async (c, next) => {
    const token = readSessionToken(c);
    const loaded = await loadUserFromSession(deps.db, token);
    c.set('user', loaded?.user ?? null);
    (c as unknown as { set: (k: string, v: unknown) => void }).set('sessionId', loaded?.sessionId ?? null);

    if (MUTATING.has(c.req.method) && usedCookieAuth(c)) {
      const origin = c.req.header('origin');
      if (origin) {
        const host = c.req.header('host');
        let originHost = '';
        try {
          originHost = new URL(origin).host;
        } catch {
          originHost = '';
        }
        if (!host || originHost !== host) {
          throw new ApiError(403, 'Cross-site request blocked');
        }
      }
    }
    await next();
  });

  const publicBaseUrl = (c: Context<HonoEnv>) => {
    const configured = deps.config.appOrigin;
    const host = c.req.header('host');
    const proto = c.req.header('x-forwarded-proto') ?? new URL(c.req.url).protocol.replace(':', '');
    // Behind a proxy or on Workers, prefer the request host unless a real
    // production origin has been configured.
    return host && /localhost|127\.0\.0\.1/.test(configured) ? `${proto}://${host}` : configured;
  };

  app.get('/robots.txt', (c) => {
    const body = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /account/',
      'Disallow: /seller/',
      'Disallow: /admin/',
      'Disallow: /api/',
      '',
      `Sitemap: ${publicBaseUrl(c)}/sitemap.xml`,
      '',
    ].join('\n');
    return c.body(body, 200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
  });

  app.get('/sitemap.xml', async (c) => {
    const base = publicBaseUrl(c);
    const [{ results: products }, { results: categories }, { results: stores }] = await Promise.all([
      deps.db.prepare(`SELECT slug FROM products WHERE status = 'active' AND deleted_at IS NULL LIMIT 5000`).all<{ slug: string }>(),
      deps.db.prepare(`SELECT slug FROM categories WHERE is_active = 1 AND deleted_at IS NULL`).all<{ slug: string }>(),
      deps.db.prepare(`SELECT slug FROM seller_stores WHERE deleted_at IS NULL`).all<{ slug: string }>(),
    ]);
    const staticPaths = ['', '/products', '/categories', '/stores', '/about', '/contact', '/faq', '/safety', '/privacy', '/terms'];
    const urls = [
      ...staticPaths.map((p) => `${base}${p}`),
      ...categories.map((cat) => `${base}/category/${cat.slug}`),
      ...stores.map((s) => `${base}/store/${s.slug}`),
      ...products.map((p) => `${base}/product/${p.slug}`),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${u}</loc></url>`)
      .join('\n')}\n</urlset>`;
    return c.body(xml, 200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
  });

  app.get('/api/health', (c) =>
    c.json({ ok: true, service: 'souq-api', time: new Date().toISOString() }),
  );

  app.route('/api/auth', authRoutes);
  app.route('/api', catalogRoutes);
  app.route('/api', productRoutes);
  app.route('/api', socialRoutes);
  app.route('/api', orderRoutes);
  app.route('/api/seller', sellerRoutes);
  app.route('/api/admin', adminRoutes);
  app.route('/api/uploads', uploadRoutes);

  app.notFound((c) => {
    if (c.req.path.startsWith('/api/')) {
      return c.json({ error: 'Endpoint not found' }, 404);
    }
    return c.text('Not found', 404);
  });

  app.onError((err, c) => {
    if (err instanceof ApiError) {
      return c.json({ error: err.message, details: err.details ?? null }, err.status as 400);
    }
    if (err instanceof ZodError) {
      const details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
      return c.json({ error: details[0]?.message ?? 'Invalid input', details }, 422);
    }
    if (err instanceof HTTPException) {
      return c.json({ error: err.message || 'Request failed' }, err.status);
    }
    console.error('[api] unhandled error', err);
    return c.json({ error: 'Internal server error' }, 500);
  });

  return app;
}

export type SouqApp = ReturnType<typeof createApp>;
