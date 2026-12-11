import type { D1DatabaseLike } from './db';
import { randomToken, sha256Hex } from './security';
import { addDays, nowIso } from './core';

export async function createSession(
  db: D1DatabaseLike,
  userId: string,
  ip: string,
  userAgent: string | null,
  days = 30,
) {
  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const id = `ses_${crypto.randomUUID().replace(/-/g, '')}`;
  const expiresAt = addDays(days);
  await db
    .prepare(
      `INSERT INTO sessions (id, user_id, token_hash, ip, user_agent, expires_at, created_at)
       VALUES (?,?,?,?,?,?,?)`,
    )
    .bind(id, userId, tokenHash, ip, userAgent ?? null, expiresAt, nowIso())
    .run();
  return { id, token, expiresAt };
}
