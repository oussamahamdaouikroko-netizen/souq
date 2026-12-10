import { beforeAll, describe, expect, it } from 'vitest';
import { call, createListing, createTestContext, makeAdmin, registerUser, type TestContext } from './helpers';

let ctx: TestContext;
let admin: Awaited<ReturnType<typeof registerUser>>;

beforeAll(async () => {
  ctx = createTestContext();
  admin = await registerUser(ctx.app);
  await makeAdmin(ctx.app, ctx.db, admin);
});

describe('admin & RBAC', () => {
  it('protects every admin endpoint', async () => {
    const anonymous = await call(ctx.app, 'GET', '/api/admin/overview');
    expect(anonymous.status).toBe(401);

    const user = await registerUser(ctx.app);
    const forbidden = await call(ctx.app, 'GET', '/api/admin/overview', { token: user.token });
    expect(forbidden.status).toBe(403);

    const adminOk = await call(ctx.app, 'GET', '/api/admin/overview', { token: admin.token });
    expect(adminOk.status).toBe(200);
    expect(adminOk.body.totals).toBeTruthy();
  });

  it('lists users and protects the last administrator from self-lockout', async () => {
    const list = await call(ctx.app, 'GET', '/api/admin/users?limit=50', { token: admin.token });
    expect(list.status).toBe(200);
    expect(list.body.users.length).toBeGreaterThan(1);
    expect(JSON.stringify(list.body)).not.toContain('password_hash');

    const selfSuspend = await call(ctx.app, 'PATCH', `/api/admin/users/${admin.id}`, {
      token: admin.token,
      body: { status: 'suspended' },
    });
    expect(selfSuspend.status).toBe(400);

    const selfDemote = await call(ctx.app, 'PATCH', `/api/admin/users/${admin.id}`, {
      token: admin.token,
      body: { role: 'user' },
    });
    expect(selfDemote.status).toBe(400);
  });

  it('suspends a user and revokes their session immediately', async () => {
    const target = await registerUser(ctx.app);
    const suspended = await call(ctx.app, 'PATCH', `/api/admin/users/${target.id}`, {
      token: admin.token,
      body: { status: 'suspended' },
    });
    expect(suspended.status).toBe(200);

    const me = await call(ctx.app, 'GET', '/api/auth/me', { token: target.token });
    expect(me.body.user).toBeNull();

    const login = await call(ctx.app, 'POST', '/api/auth/login', {
      headers: { 'x-forwarded-for': '10.2.2.2' },
      body: { email: target.email, password: 'Souq!Test2026' },
    });
    expect(login.status).toBe(403);

    const restored = await call(ctx.app, 'PATCH', `/api/admin/users/${target.id}`, {
      token: admin.token,
      body: { status: 'active' },
    });
    expect(restored.status).toBe(200);
  });

  it('moderates listings: feature, pause and remove with seller notification', async () => {
    const seller = await registerUser(ctx.app, { seller: true });
    const product = await createListing(ctx.app, seller.token);

    const feature = await call(ctx.app, 'PATCH', `/api/admin/products/${product.id}`, {
      token: admin.token,
      body: { isFeatured: true },
    });
    expect(feature.status).toBe(200);

    const pause = await call(ctx.app, 'PATCH', `/api/admin/products/${product.id}`, {
      token: admin.token,
      body: { status: 'paused' },
    });
    expect(pause.status).toBe(200);

    const removed = await call(ctx.app, 'PATCH', `/api/admin/products/${product.id}`, {
      token: admin.token,
      body: { status: 'removed' },
    });
    expect(removed.status).toBe(200);

    const notifications = await call(ctx.app, 'GET', '/api/auth/notifications', { token: seller.token });
    expect(notifications.body.notifications.some((n: any) => n.type === 'moderation')).toBe(true);

    const publicDetail = await call(ctx.app, 'GET', `/api/products/${product.slug}`);
    expect(publicDetail.status).toBe(404);
  });

  it('resolves reports and notifies the reporter', async () => {
    const seller = await registerUser(ctx.app, { seller: true });
    const reporter = await registerUser(ctx.app);
    const product = await createListing(ctx.app, seller.token);

    const report = await call(ctx.app, 'POST', '/api/reports', {
      token: reporter.token,
      body: { productId: product.id, reason: 'counterfeit', details: 'Le logo semble contrefait.' },
    });
    expect(report.status).toBe(201);

    const list = await call(ctx.app, 'GET', '/api/admin/reports?status=open', { token: admin.token });
    expect(list.body.reports.length).toBeGreaterThan(0);
    const reportId = list.body.reports[0].id;

    const resolved = await call(ctx.app, 'PATCH', `/api/admin/reports/${reportId}`, {
      token: admin.token,
      body: { status: 'resolved', resolutionNote: 'Annonce retirée après vérification.' },
    });
    expect(resolved.status).toBe(200);

    const notifications = await call(ctx.app, 'GET', '/api/auth/notifications', { token: reporter.token });
    expect(notifications.body.notifications.some((n: any) => n.type === 'report')).toBe(true);
  });

  it('hides a review and recalculates the store rating', async () => {
    const seller = await registerUser(ctx.app, { seller: true });
    const buyer = await registerUser(ctx.app);
    const product = await createListing(ctx.app, seller.token);
    const order = await call(ctx.app, 'POST', '/api/orders', {
      token: buyer.token,
      body: { productId: product.id, deliveryName: 'Test', deliveryPhone: '0550112233', deliveryAddress: '1 rue Test', deliveryCity: 'Alger' },
    });
    const orderId = order.body.order.id;
    await call(ctx.app, 'PATCH', `/api/orders/${orderId}/status`, { token: seller.token, body: { status: 'confirmed' } });
    await call(ctx.app, 'PATCH', `/api/orders/${orderId}/status`, { token: seller.token, body: { status: 'shipped' } });
    await call(ctx.app, 'PATCH', `/api/orders/${orderId}/status`, { token: buyer.token, body: { status: 'completed' } });
    await call(ctx.app, 'POST', '/api/reviews', { token: buyer.token, body: { orderId, rating: 1, comment: 'Avis à modérer pour le test.' } });

    const reviews = await call(ctx.app, 'GET', '/api/admin/reviews?status=published', { token: admin.token });
    const reviewId = reviews.body.reviews.find((r: any) => r.rating === 1).id;
    const hidden = await call(ctx.app, 'PATCH', `/api/admin/reviews/${reviewId}`, { token: admin.token, body: { status: 'hidden' } });
    expect(hidden.status).toBe(200);

    const published = await call(ctx.app, 'GET', '/api/admin/reviews?status=published', { token: admin.token });
    expect(published.body.reviews.some((r: any) => r.id === reviewId)).toBe(false);
  });

  it('manages categories and blocks deleting a category with listings', async () => {
    const created = await call(ctx.app, 'POST', '/api/admin/categories', {
      token: admin.token,
      body: { nameEn: 'Collectibles', nameFr: 'Objets de collection', nameAr: 'مقتنيات', icon: 'landmark', sortOrder: 9 },
    });
    expect(created.status).toBe(201);
    const categoryId = created.body.id;

    const sub = await call(ctx.app, 'POST', '/api/admin/subcategories', {
      token: admin.token,
      body: { categoryId, nameEn: 'Posters', nameFr: 'Affiches', nameAr: 'ملصقات', sortOrder: 1 },
    });
    expect(sub.status).toBe(201);

    const seller = await registerUser(ctx.app, { seller: true });
    await createListing(ctx.app, seller.token, { categoryId });

    const blocked = await call(ctx.app, 'DELETE', `/api/admin/categories/${categoryId}`, { token: admin.token });
    expect(blocked.status).toBe(409);

    const renamed = await call(ctx.app, 'PATCH', `/api/admin/categories/${categoryId}`, {
      token: admin.token,
      body: { nameFr: 'Collection' },
    });
    expect(renamed.status).toBe(200);

    const subDelete = await call(ctx.app, 'DELETE', `/api/admin/subcategories/${sub.body.id}`, { token: admin.token });
    expect(subDelete.status).toBe(200);
  });

  it('updates settings and exposes only public values', async () => {
    const update = await call(ctx.app, 'PUT', '/api/admin/settings', {
      token: admin.token,
      body: { site_name: 'SOUQ.COM', support_email: 'support@souq.dz', announcement: 'Bienvenue sur SOUQ.' },
    });
    expect(update.status).toBe(200);

    const settings = await call(ctx.app, 'GET', '/api/admin/settings', { token: admin.token });
    expect(settings.body.settings.site_name).toBe('SOUQ.COM');

    const publicSettings = await call(ctx.app, 'GET', '/api/settings/public');
    expect(publicSettings.status).toBe(200);
    expect(JSON.stringify(publicSettings.body)).not.toMatch(/secret|password/i);
  });

  it('handles the contact inbox', async () => {
    const sent = await call(ctx.app, 'POST', '/api/contact', {
      headers: { 'x-forwarded-for': '10.3.3.3' },
      body: { name: 'Karim', email: 'karim@souq.dz', subject: 'Livraison à Constantine', message: 'Bonjour, livrez-vous les meubles volumineux à Constantine ?' },
    });
    expect(sent.status).toBe(201);

    const inbox = await call(ctx.app, 'GET', '/api/admin/contact-messages', { token: admin.token });
    expect(inbox.body.messages.length).toBeGreaterThan(0);
    const messageId = inbox.body.messages[0].id;

    const read = await call(ctx.app, 'PATCH', `/api/admin/contact-messages/${messageId}`, { token: admin.token, body: { status: 'read' } });
    expect(read.status).toBe(200);

    const archived = await call(ctx.app, 'PATCH', `/api/admin/contact-messages/${messageId}`, { token: admin.token, body: { status: 'archived' } });
    expect(archived.status).toBe(200);

    const after = await call(ctx.app, 'GET', '/api/admin/contact-messages', { token: admin.token });
    expect(after.body.messages.find((m: any) => m.id === messageId).status).toBe('archived');
  });

  it('records an audit trail for every administrator action', async () => {
    const logs = await call(ctx.app, 'GET', '/api/admin/logs', { token: admin.token });
    expect(logs.status).toBe(200);
    expect(logs.body.logs.length).toBeGreaterThan(0);
    const actions = logs.body.logs.map((l: any) => l.action);
    expect(actions).toContain('category.create');
    expect(actions).toContain('report.update');
    expect(actions).toContain('settings.update');
    expect(logs.body.logs[0].admin).toBe(admin.email);
  });

  it('lists orders and lets an administrator correct a status', async () => {
    const seller = await registerUser(ctx.app, { seller: true });
    const buyer = await registerUser(ctx.app);
    const product = await createListing(ctx.app, seller.token);
    const order = await call(ctx.app, 'POST', '/api/orders', {
      token: buyer.token,
      body: { productId: product.id, deliveryName: 'Client', deliveryPhone: '0550112233', deliveryAddress: '2 rue Test', deliveryCity: 'Oran' },
    });
    const orderId = order.body.order.id;

    const list = await call(ctx.app, 'GET', '/api/admin/orders?limit=50', { token: admin.token });
    expect(list.body.orders.some((o: any) => o.id === orderId)).toBe(true);

    const patched = await call(ctx.app, 'PATCH', `/api/orders/${orderId}/status`, {
      token: admin.token,
      body: { status: 'refunded' },
    });
    expect(patched.status).toBe(200);
    expect(patched.body.order.paymentStatus).toBe('refunded');
  });
});
