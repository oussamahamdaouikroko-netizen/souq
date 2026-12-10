/**
 * Cloudflare Worker entry point.
 * Bindings (see wrangler.toml): DB (D1), R2 (R2 bucket), APP_ORIGIN, SESSION_DAYS, ENVIRONMENT.
 */
import { createApp } from './app';
import type { D1DatabaseLike } from './lib/db';
import { R2Storage, type R2BucketLike } from './lib/storage';
import type { AppConfig, StorageDriver } from './lib/context';

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
  props: unknown;
}
interface ScheduledController {
  scheduledTime: number;
  cron: string;
}

interface AssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

interface Env {
  DB: D1DatabaseLike;
  R2?: R2BucketLike;
  ASSETS?: AssetsFetcher;
  APP_ORIGIN?: string;
  SESSION_DAYS?: string;
  ENVIRONMENT?: string;
}

class UnconfiguredStorage implements StorageDriver {
  async put() {
    throw new Error('R2 bucket is not configured. Bind an R2 bucket named R2 to enable uploads.');
  }
}

let cachedApp: ReturnType<typeof createApp> | null = null;

function buildApp(env: Env) {
  if (cachedApp) return cachedApp;
  const config: AppConfig = {
    appOrigin: env.APP_ORIGIN ?? 'https://souq.pages.dev',
    isProduction: env.ENVIRONMENT !== 'development',
    sessionDays: Number(env.SESSION_DAYS ?? 30),
    allowDevReset: false,
  };
  cachedApp = createApp({
    db: env.DB,
    storage: env.R2 ? new R2Storage(env.R2) : new UnconfiguredStorage(),
    config,
  });
  return cachedApp;
}

const BACKEND_PATHS = ['/api/', '/sitemap.xml', '/robots.txt'];

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);
    const isBackend = BACKEND_PATHS.some((prefix) => pathname === prefix || pathname.startsWith(prefix));
    // Static assets (including the SPA fallback) are served by Cloudflare,
    // the Hono application only handles the API and the dynamic sitemap.
    if (!isBackend && env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return buildApp(env).fetch(request, env, ctx);
  },
  async scheduled(_event: ScheduledController, env: Env): Promise<void> {
    const now = new Date().toISOString();
    await env.DB.prepare(
      `UPDATE products SET status = 'expired' WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at < ?`,
    )
      .bind(now)
      .run();
    await env.DB.prepare(`DELETE FROM sessions WHERE expires_at < ?`).bind(now).run();
    await env.DB.prepare(`DELETE FROM rate_limits WHERE window_start < ?`)
      .bind(new Date(Date.now() - 86_400_000).toISOString())
      .run();
  },
};
