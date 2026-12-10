import type { D1DatabaseLike } from './db';

/**
 * Fixed-window rate limiter persisted in SQLite/D1 so it works on stateless Workers.
 * Returns false when the caller is over the limit.
 */
export async function checkRateLimit(
  db: D1DatabaseLike,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  const now = Date.now();
  const windowStart = new Date(Math.floor(now / (windowSeconds * 1000)) * windowSeconds * 1000).toISOString();
  try {
    await db
      .prepare(
        `INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)
         ON CONFLICT(key) DO UPDATE SET
           count = CASE WHEN rate_limits.window_start = excluded.window_start THEN rate_limits.count + 1 ELSE 1 END,
           window_start = excluded.window_start`,
      )
      .bind(key, windowStart)
      .run();
    const row = await db
      .prepare(`SELECT count FROM rate_limits WHERE key = ?`)
      .bind(key)
      .first<{ count: number }>();
    return (row?.count ?? 1) <= limit;
  } catch {
    // Never block traffic because the limiter itself failed.
    return true;
  }
}

export async function pruneRateLimits(db: D1DatabaseLike) {
  const cutoff = new Date(Date.now() - 86_400_000).toISOString();
  await db.prepare(`DELETE FROM rate_limits WHERE window_start < ?`).bind(cutoff).run();
}
