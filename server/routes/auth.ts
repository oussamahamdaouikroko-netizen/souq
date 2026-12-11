import { Hono } from 'hono';
import type { AuthUser, HonoEnv } from '../lib/context';
import { deps, currentUser } from '../lib/context';
import { apiError, unauthorized } from '../lib/errors';
import { requireUser, setSessionCookie, clearSessionCookie, readSessionToken } from '../lib/guards';
import { hashPassword, randomToken, sha256Hex, verifyPassword, passwordIssues } from '../lib/security';
import { createSession } from '../lib/session';
import { checkRateLimit } from '../lib/rate-limit';
import {
  forgotSchema,
  loginSchema,
  passwordChangeSchema,
  profileSchema,
  registerSchema,
  resetSchema,
} from '../lib/validation';
import { newId, nowIso, slugify, addDays } from '../lib/core';
import { notify } from '../lib/queries';

export const authRoutes = new Hono<HonoEnv>();

async function userPayload(db: HonoEnv['Variables']['deps']['db'], user: AuthUser) {
  const [profile, store, counts] = await Promise.all([
    db.prepare(`SELECT * FROM user_profiles WHERE user_id = ?`).bind(user.id).first<Record<string, unknown>>(),
    db
      .prepare(`SELECT id, slug, name, description, city, wilaya, phone, email, logo_url, cover_url, response_time, is_verified, rating_avg, rating_count FROM seller_stores WHERE user_id = ? AND deleted_at IS NULL`)
      .bind(user.id)
      .first<Record<string, unknown>>(),
    db
      .prepare(
        `SELECT
          (SELECT COUNT(*) FROM favorites WHERE user_id = ?) AS favorites,
          (SELECT COUNT(*) FROM conversations WHERE (buyer_id = ? OR seller_id = ?) AND
             (CASE WHEN buyer_id = ? THEN buyer_unread ELSE seller_unread END) > 0) AS unread_conversations,
          (SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0) AS unread_notifications,
          (SELECT COUNT(*) FROM orders WHERE buyer_id = ?) AS purchases,
          (SELECT COUNT(*) FROM products WHERE seller_id = ? AND deleted_at IS NULL) AS listings`,
      )
      .bind(user.id, user.id, user.id, user.id, user.id, user.id, user.id)
      .first<Record<string, number>>(),
  ]);
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    isSeller: user.isSeller,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    locale: user.locale,
    store: store
      ? {
          id: store.id,
          slug: store.slug,
          name: store.name,
          description: store.description,
          city: store.city,
          wilaya: store.wilaya,
          phone: store.phone,
          email: store.email,
          logoUrl: store.logo_url,
          coverUrl: store.cover_url,
          responseTime: store.response_time,
          verified: store.is_verified === 1,
          rating: store.rating_avg,
          ratingCount: store.rating_count,
        }
      : null,
    profile: profile
      ? {
          phone: profile.phone,
          bio: profile.bio,
          city: profile.city,
          wilaya: profile.wilaya,
          address: profile.address,
          locale: profile.locale,
        }
      : null,
    counts: {
      favorites: counts?.favorites ?? 0,
      unreadConversations: counts?.unread_conversations ?? 0,
      unreadNotifications: counts?.unread_notifications ?? 0,
      purchases: counts?.purchases ?? 0,
      listings: counts?.listings ?? 0,
    },
  };
}

authRoutes.post('/register', async (c) => {
  const { db } = deps(c);
  const ip = c.get('ip');
  if (!(await checkRateLimit(db, `register:${ip}`, 10, 3600))) {
    throw apiError(429, 'Too many attempts. Please try again later.');
  }
  const data = registerSchema.parse(await c.req.json());
  const issues = passwordIssues(data.password);
  if (issues.length) throw apiError(422, `Weak password: ${issues.join(', ')}`);

  const existing = await db.prepare(`SELECT id FROM users WHERE email = ?`).bind(data.email).first();
  if (existing) throw apiError(409, 'An account with this email already exists');

  const userId = newId('usr');
  const now = nowIso();
  const passwordHash = await hashPassword(data.password);
  await db
    .prepare(
      `INSERT INTO users (id, email, password_hash, role, is_seller, status, email_verified, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
    )
    .bind(userId, data.email, passwordHash, 'user', data.becomeSeller ? 1 : 0, 'active', 0, now, now)
    .run();
  await db
    .prepare(
      `INSERT INTO user_profiles (user_id, full_name, phone, locale, created_at, updated_at)
       VALUES (?,?,?,?,?,?)`,
    )
    .bind(userId, data.fullName, data.phone ?? null, data.locale, now, now)
    .run();

  if (data.becomeSeller) {
    let slug = slugify(data.fullName) || 'boutique';
    const clash = await db.prepare(`SELECT id FROM seller_stores WHERE slug = ?`).bind(slug).first();
    if (clash) slug = `${slug}-${userId.slice(-4)}`;
    await db
      .prepare(
        `INSERT INTO seller_stores (id, user_id, slug, name, description, city, wilaya, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        newId('str'),
        userId,
        slug,
        `${data.fullName}'s shop`,
        null,
        null,
        null,
        now,
        now,
      )
      .run();
  }

  await notify(
    db,
    userId,
    'welcome',
    'Welcome to SOUQ.COM',
    'Complete your profile and start exploring the marketplace.',
    '/account/settings',
  );

  const user: AuthUser = {
    id: userId,
    email: data.email,
    role: 'user',
    isSeller: Boolean(data.becomeSeller),
    status: 'active',
    fullName: data.fullName,
    avatarUrl: null,
    locale: data.locale,
    storeId: null,
    storeSlug: null,
  };
  const session = await createSession(db, userId, ip, c.req.header('user-agent') ?? null, deps(c).config.sessionDays);
  setSessionCookie(c, session.token, deps(c), session.expiresAt);
  const refreshed = await db
    .prepare(`SELECT st.id AS store_id, st.slug AS store_slug FROM seller_stores st WHERE st.user_id = ?`)
    .bind(userId)
    .first<{ store_id: string; store_slug: string }>();
  user.storeId = refreshed?.store_id ?? null;
  user.storeSlug = refreshed?.store_slug ?? null;
  return c.json({ user: await userPayload(db, user), token: session.token }, 201);
});

authRoutes.post('/login', async (c) => {
  const { db } = deps(c);
  const ip = c.get('ip');
  const data = loginSchema.parse(await c.req.json());
  if (!(await checkRateLimit(db, `login:${ip}`, 25, 900))) {
    throw apiError(429, 'Too many login attempts. Try again in a few minutes.');
  }
  if (!(await checkRateLimit(db, `login:${ip}:${data.email}`, 10, 900))) {
    throw apiError(429, 'Too many login attempts for this account.');
  }
  const row = await db
    .prepare(
      `SELECT u.*, p.full_name, p.avatar_url, p.locale, st.id AS store_id, st.slug AS store_slug
         FROM users u
    LEFT JOIN user_profiles p ON p.user_id = u.id
    LEFT JOIN seller_stores st ON st.user_id = u.id AND st.deleted_at IS NULL
        WHERE u.email = ? AND u.deleted_at IS NULL`,
    )
    .bind(data.email)
    .first<{
      id: string;
      email: string;
      password_hash: string;
      role: 'user' | 'admin';
      is_seller: number;
      status: string;
      full_name: string | null;
      avatar_url: string | null;
      locale: string | null;
      store_id: string | null;
      store_slug: string | null;
    }>();
  const valid = row ? await verifyPassword(data.password, row.password_hash) : false;
  if (!row || !valid) throw apiError(401, 'Invalid email or password');
  if (row.status === 'suspended') throw apiError(403, 'This account has been suspended. Contact support.');

  const session = await createSession(db, row.id, ip, c.req.header('user-agent') ?? null, deps(c).config.sessionDays);
  await db.prepare(`UPDATE users SET last_login_at = ? WHERE id = ?`).bind(nowIso(), row.id).run();
  setSessionCookie(c, session.token, deps(c), session.expiresAt);

  const user: AuthUser = {
    id: row.id,
    email: row.email,
    role: row.role,
    isSeller: row.is_seller === 1,
    status: 'active',
    fullName: row.full_name ?? row.email.split('@')[0],
    avatarUrl: row.avatar_url,
    locale: row.locale ?? 'fr',
    storeId: row.store_id,
    storeSlug: row.store_slug,
  };
  return c.json({ user: await userPayload(db, user), token: session.token });
});

authRoutes.post('/logout', async (c) => {
  const { db } = deps(c);
  const token = readSessionToken(c);
  if (token) {
    await db
      .prepare(`UPDATE sessions SET revoked_at = ? WHERE token_hash = ?`)
      .bind(nowIso(), await sha256Hex(token))
      .run();
  }
  clearSessionCookie(c);
  return c.json({ ok: true });
});

authRoutes.get('/me', async (c) => {
  const { db } = deps(c);
  const user = currentUser(c);
  if (!user) return c.json({ user: null });
  return c.json({ user: await userPayload(db, user) });
});

authRoutes.patch('/me', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  const data = profileSchema.parse(await c.req.json());
  await db
    .prepare(
      `UPDATE user_profiles SET full_name = ?, phone = ?, bio = ?, city = ?, wilaya = ?, address = ?, avatar_url = COALESCE(?, avatar_url), locale = COALESCE(?, locale), updated_at = ?
       WHERE user_id = ?`,
    )
    .bind(
      data.fullName,
      data.phone ?? null,
      data.bio ?? null,
      data.city ?? null,
      data.wilaya ?? null,
      data.address ?? null,
      data.avatarUrl ?? null,
      data.locale ?? null,
      nowIso(),
      user.id,
    )
    .run();
  const refreshed = currentUser(c)!;
  refreshed.fullName = data.fullName;
  return c.json({ user: await userPayload(db, refreshed) });
});

authRoutes.post('/me/password', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  const data = passwordChangeSchema.parse(await c.req.json());
  const row = await db.prepare(`SELECT password_hash FROM users WHERE id = ?`).bind(user.id).first<{ password_hash: string }>();
  if (!row || !(await verifyPassword(data.currentPassword, row.password_hash))) {
    throw apiError(400, 'Current password is incorrect');
  }
  const issues = passwordIssues(data.newPassword);
  if (issues.length) throw apiError(422, `Weak password: ${issues.join(', ')}`);
  await db
    .prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`)
    .bind(await hashPassword(data.newPassword), nowIso(), user.id)
    .run();
  return c.json({ ok: true });
});

authRoutes.post('/forgot-password', async (c) => {
  const { db, config } = deps(c);
  const ip = c.get('ip');
  if (!(await checkRateLimit(db, `forgot:${ip}`, 8, 3600))) {
    throw apiError(429, 'Too many reset requests. Please try again later.');
  }
  const data = forgotSchema.parse(await c.req.json());
  const row = await db
    .prepare(`SELECT id FROM users WHERE email = ? AND deleted_at IS NULL AND status = 'active'`)
    .bind(data.email)
    .first<{ id: string }>();
  let devResetUrl: string | null = null;
  if (row) {
    const token = randomToken(32);
    await db
      .prepare(`INSERT INTO password_resets (id, user_id, token_hash, expires_at, created_at) VALUES (?,?,?,?,?)`)
      .bind(newId('rst'), row.id, await sha256Hex(token), addDays(1 / 24), nowIso())
      .run();
    if (!config.isProduction) devResetUrl = `/reset-password?token=${token}`;
  }
  // Same response whether or not the account exists (no account enumeration).
  return c.json({
    ok: true,
    message: 'If an account exists for this email, a reset link has been generated.',
    devResetUrl,
  });
});

authRoutes.post('/reset-password', async (c) => {
  const { db } = deps(c);
  const data = resetSchema.parse(await c.req.json());
  const issues = passwordIssues(data.password);
  if (issues.length) throw apiError(422, `Weak password: ${issues.join(', ')}`);
  const tokenHash = await sha256Hex(data.token);
  const row = await db
    .prepare(
      `SELECT id, user_id FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?`,
    )
    .bind(tokenHash, nowIso())
    .first<{ id: string; user_id: string }>();
  if (!row) throw apiError(400, 'This reset link is invalid or has expired');
  await db
    .prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`)
    .bind(await hashPassword(data.password), nowIso(), row.user_id)
    .run();
  await db.prepare(`UPDATE password_resets SET used_at = ? WHERE id = ?`).bind(nowIso(), row.id).run();
  await db.prepare(`UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL`).bind(nowIso(), row.user_id).run();
  return c.json({ ok: true });
});

authRoutes.get('/notifications', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  const { results } = await db
    .prepare(
      `SELECT id, type, title, body, link, is_read, created_at FROM notifications
        WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
    )
    .bind(user.id)
    .all<Record<string, unknown>>();
  return c.json({
    notifications: results.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      link: n.link,
      isRead: n.is_read === 1,
      createdAt: n.created_at,
    })),
  });
});

authRoutes.post('/notifications/read', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  const body = await c.req.json().catch(() => ({}));
  if (body?.id) {
    await db.prepare(`UPDATE notifications SET is_read = 1 WHERE user_id = ? AND id = ?`).bind(user.id, body.id).run();
  } else {
    await db.prepare(`UPDATE notifications SET is_read = 1 WHERE user_id = ?`).bind(user.id).run();
  }
  return c.json({ ok: true });
});

authRoutes.delete('/me', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  const now = nowIso();
  await db
    .prepare(`UPDATE users SET status = 'deleted', deleted_at = ?, email = ? WHERE id = ?`)
    .bind(now, `deleted+${user.id}@souq.invalid`, user.id)
    .run();
  await db.prepare(`UPDATE sessions SET revoked_at = ? WHERE user_id = ?`).bind(now, user.id).run();
  await db
    .prepare(`UPDATE products SET status = 'removed', deleted_at = ? WHERE seller_id = ?`)
    .bind(now, user.id)
    .run();
  clearSessionCookie(c);
  return c.json({ ok: true });
});

export { userPayload };
