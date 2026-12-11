import { beforeAll, describe, expect, it } from 'vitest';
import { call, cookieFrom, createTestContext, registerUser, type TestContext } from './helpers';

let ctx: TestContext;

beforeAll(() => {
  ctx = createTestContext();
});

describe('authentication & sessions', () => {
  it('registers a user with a hashed password and opens a session', async () => {
    const response = await call(ctx.app, 'POST', '/api/auth/register', {
      headers: { 'x-forwarded-for': '10.1.0.1' },
      body: { email: 'amina.test@souq.dz', password: 'Souq!Test2026', fullName: 'Amina Test', phone: '0551112233', acceptTerms: true, locale: 'fr' },
    });
    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe('amina.test@souq.dz');
    expect(response.body.token).toMatch(/^[a-f0-9]{64}$/);

    const setCookie = response.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain('souq_session=');
    expect(setCookie.toLowerCase()).toContain('httponly');

    const stored = await ctx.db.prepare(`SELECT password_hash FROM users WHERE email = ?`).bind('amina.test@souq.dz').first<{ password_hash: string }>();
    expect(stored?.password_hash.startsWith('pbkdf2$sha256$210000$')).toBe(true);
    expect(stored?.password_hash).not.toContain('Souq!Test2026');

    const me = await call(ctx.app, 'GET', '/api/auth/me', { token: response.body.token });
    expect(me.status).toBe(200);
    expect(me.body.user.fullName).toBe('Amina Test');
  });

  it('rejects duplicate emails, weak passwords and missing terms', async () => {
    const duplicate = await call(ctx.app, 'POST', '/api/auth/register', {
      headers: { 'x-forwarded-for': '10.1.0.2' },
      body: { email: 'amina.test@souq.dz', password: 'Souq!Test2026', fullName: 'Clone', acceptTerms: true },
    });
    expect(duplicate.status).toBe(409);

    const weak = await call(ctx.app, 'POST', '/api/auth/register', {
      headers: { 'x-forwarded-for': '10.1.0.3' },
      body: { email: 'weak@souq.dz', password: 'password', fullName: 'Weak Pass', acceptTerms: true },
    });
    expect(weak.status).toBe(422);

    const noTerms = await call(ctx.app, 'POST', '/api/auth/register', {
      headers: { 'x-forwarded-for': '10.1.0.4' },
      body: { email: 'noterms@souq.dz', password: 'Souq!Test2026', fullName: 'No Terms' },
    });
    expect(noTerms.status).toBe(422);
  });

  it('logs in, refuses wrong credentials and supports logout', async () => {
    const wrong = await call(ctx.app, 'POST', '/api/auth/login', {
      headers: { 'x-forwarded-for': '10.1.0.5' },
      body: { email: 'amina.test@souq.dz', password: 'WrongPassword1' },
    });
    expect(wrong.status).toBe(401);

    const login = await call(ctx.app, 'POST', '/api/auth/login', {
      headers: { 'x-forwarded-for': '10.1.0.6' },
      body: { email: 'amina.test@souq.dz', password: 'Souq!Test2026' },
    });
    expect(login.status).toBe(200);
    const cookie = cookieFrom(login.headers);

    const me = await call(ctx.app, 'GET', '/api/auth/me', { cookie });
    expect(me.body.user.email).toBe('amina.test@souq.dz');

    const logout = await call(ctx.app, 'POST', '/api/auth/logout', { cookie, body: {} });
    expect(logout.status).toBe(200);

    const after = await call(ctx.app, 'GET', '/api/auth/me', { cookie });
    expect(after.body.user).toBeNull();
  });

  it('blocks cross-site mutations that use the session cookie', async () => {
    const login = await call(ctx.app, 'POST', '/api/auth/login', {
      headers: { 'x-forwarded-for': '10.1.0.7' },
      body: { email: 'amina.test@souq.dz', password: 'Souq!Test2026' },
    });
    const cookie = cookieFrom(login.headers);
    const blocked = await call(ctx.app, 'PATCH', '/api/auth/me', {
      cookie,
      headers: { origin: 'https://evil.example' },
      body: { fullName: 'Hacked Account' },
    });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error).toMatch(/Cross-site/i);
  });

  it('updates the profile and changes the password', async () => {
    const user = await registerUser(ctx.app);
    const update = await call(ctx.app, 'PATCH', '/api/auth/me', {
      token: user.token,
      body: { fullName: 'Nouveau Nom', phone: '0661234567', bio: 'Collectionneur de radios.', city: 'Oran', wilaya: 'Oran', locale: 'ar' },
    });
    expect(update.status).toBe(200);

    const me = await call(ctx.app, 'GET', '/api/auth/me', { token: user.token });
    expect(me.body.user.fullName).toBe('Nouveau Nom');
    expect(me.body.user.profile.city).toBe('Oran');

    const wrongCurrent = await call(ctx.app, 'POST', '/api/auth/me/password', {
      token: user.token,
      body: { currentPassword: 'nope', newPassword: 'Another!Pass2026' },
    });
    expect([400, 401]).toContain(wrongCurrent.status);

    const changed = await call(ctx.app, 'POST', '/api/auth/me/password', {
      token: user.token,
      body: { currentPassword: 'Souq!Test2026', newPassword: 'Another!Pass2026' },
    });
    expect(changed.status).toBe(200);

    const login = await call(ctx.app, 'POST', '/api/auth/login', {
      headers: { 'x-forwarded-for': '10.1.0.8' },
      body: { email: user.email, password: 'Another!Pass2026' },
    });
    expect(login.status).toBe(200);
  });

  it('runs the password reset flow end to end', async () => {
    const user = await registerUser(ctx.app);
    const forgot = await call(ctx.app, 'POST', '/api/auth/forgot-password', {
      headers: { 'x-forwarded-for': '10.1.0.9' },
      body: { email: user.email },
    });
    expect(forgot.status).toBe(200);
    expect(typeof forgot.body.devResetUrl).toBe('string');
    const token = String(forgot.body.devResetUrl).split('token=')[1];
    expect(token.length).toBeGreaterThan(20);

    const reset = await call(ctx.app, 'POST', '/api/auth/reset-password', {
      headers: { 'x-forwarded-for': '10.1.0.10' },
      body: { token, password: 'Reset!Pass2026' },
    });
    expect(reset.status).toBe(200);

    const login = await call(ctx.app, 'POST', '/api/auth/login', {
      headers: { 'x-forwarded-for': '10.1.0.11' },
      body: { email: user.email, password: 'Reset!Pass2026' },
    });
    expect(login.status).toBe(200);

    const reused = await call(ctx.app, 'POST', '/api/auth/reset-password', {
      headers: { 'x-forwarded-for': '10.1.0.12' },
      body: { token, password: 'Third!Pass2026' },
    });
    expect(reused.status).toBeGreaterThanOrEqual(400);
  });

  it('serves notifications and marks them as read', async () => {
    const user = await registerUser(ctx.app);
    const notifications = await call(ctx.app, 'GET', '/api/auth/notifications', { token: user.token });
    expect(notifications.status).toBe(200);
    expect(notifications.body.notifications.length).toBeGreaterThan(0);

    const read = await call(ctx.app, 'POST', '/api/auth/notifications/read', { token: user.token, body: {} });
    expect(read.status).toBe(200);

    const after = await call(ctx.app, 'GET', '/api/auth/notifications', { token: user.token });
    expect(after.body.notifications.every((n: any) => n.isRead)).toBe(true);
  });

  it('deletes the account and invalidates the session', async () => {
    const user = await registerUser(ctx.app);
    const deleted = await call(ctx.app, 'DELETE', '/api/auth/me', { token: user.token });
    expect(deleted.status).toBe(200);

    const me = await call(ctx.app, 'GET', '/api/auth/me', { token: user.token });
    expect(me.body.user).toBeNull();

    const login = await call(ctx.app, 'POST', '/api/auth/login', {
      headers: { 'x-forwarded-for': '10.1.0.13' },
      body: { email: user.email, password: 'Souq!Test2026' },
    });
    expect(login.status).toBe(401);
  });

  it('requires authentication on private endpoints', async () => {
    const favorites = await call(ctx.app, 'GET', '/api/favorites');
    expect(favorites.status).toBe(401);
    const orders = await call(ctx.app, 'GET', '/api/orders');
    expect(orders.status).toBe(401);
  });
});
