import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { Context } from 'hono';
import type { AppDeps, AuthUser, HonoEnv } from './context';
import { forbidden, unauthorized } from './errors';
import { sha256Hex } from './security';
import type { D1DatabaseLike } from './db';

export const SESSION_COOKIE = 'souq_session';

export function readSessionToken(c: Context<HonoEnv>): string | null {
  const auth = c.req.header('authorization');
  if (auth?.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  return getCookie(c, SESSION_COOKIE) ?? null;
}

export function usedCookieAuth(c: Context<HonoEnv>): boolean {
  const auth = c.req.header('authorization');
  if (auth?.toLowerCase().startsWith('bearer ')) return false;
  return Boolean(getCookie(c, SESSION_COOKIE));
}

interface SessionRow {
  session_id: string;
  expires_at: string;
  id: string;
  email: string;
  role: 'user' | 'admin';
  is_seller: number;
  status: 'active' | 'suspended';
  full_name: string | null;
  avatar_url: string | null;
  locale: string | null;
  store_id: string | null;
  store_slug: string | null;
}

export async function loadUserFromSession(
  db: D1DatabaseLike,
  token: string | null,
): Promise<{ user: AuthUser; sessionId: string } | null> {
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await db
    .prepare(
      `SELECT s.id AS session_id, s.expires_at,
              u.id, u.email, u.role, u.is_seller, u.status,
              p.full_name, p.avatar_url, p.locale,
              st.id AS store_id, st.slug AS store_slug
         FROM sessions s
         JOIN users u ON u.id = s.user_id
    LEFT JOIN user_profiles p ON p.user_id = u.id
    LEFT JOIN seller_stores st ON st.user_id = u.id AND st.deleted_at IS NULL
        WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ? AND u.deleted_at IS NULL`,
    )
    .bind(tokenHash, new Date().toISOString())
    .first<SessionRow>();
  if (!row) return null;
  if (row.status === 'suspended') return null;
  return {
    sessionId: row.session_id,
    user: {
      id: row.id,
      email: row.email,
      role: row.role,
      isSeller: row.is_seller === 1,
      status: row.status,
      fullName: row.full_name ?? row.email.split('@')[0],
      avatarUrl: row.avatar_url,
      locale: row.locale ?? 'fr',
      storeId: row.store_id,
      storeSlug: row.store_slug,
    },
  };
}

export function requireUser(c: Context<HonoEnv>): AuthUser {
  const user = c.get('user');
  if (!user) throw unauthorized();
  return user;
}

export function requireAdmin(c: Context<HonoEnv>): AuthUser {
  const user = requireUser(c);
  if (user.role !== 'admin') throw forbidden('Administrator access required');
  return user;
}

export function requireSeller(c: Context<HonoEnv>): AuthUser {
  const user = requireUser(c);
  if (!user.isSeller && user.role !== 'admin') throw forbidden('Seller account required');
  return user;
}

export function setSessionCookie(
  c: Context<HonoEnv>,
  token: string,
  deps: AppDeps,
  expiresAt: string,
) {
  const maxAge = Math.max(60, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: deps.config.isProduction,
    sameSite: 'Lax',
    path: '/',
    maxAge,
  });
}

export function clearSessionCookie(c: Context<HonoEnv>) {
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
}
