import { beforeAll, describe, expect, it } from 'vitest';
import { call, createListing, createTestContext, registerUser, type TestContext } from './helpers';

let ctx: TestContext;

beforeAll(() => {
  ctx = createTestContext();
});

describe('favorites, messaging and reports', () => {
  it('adds and removes favorites idempotently', async () => {
    const seller = await registerUser(ctx.app, { seller: true });
    const buyer = await registerUser(ctx.app);
    const product = await createListing(ctx.app, seller.token);

    const add = await call(ctx.app, 'POST', '/api/favorites', { token: buyer.token, body: { productId: product.id } });
    expect([200, 201]).toContain(add.status);
    const again = await call(ctx.app, 'POST', '/api/favorites', { token: buyer.token, body: { productId: product.id } });
    expect([200, 201]).toContain(again.status);

    const list = await call(ctx.app, 'GET', '/api/favorites', { token: buyer.token });
    expect(list.body.products).toHaveLength(1);
    expect(list.body.products[0].id).toBe(product.id);

    const me = await call(ctx.app, 'GET', '/api/auth/me', { token: buyer.token });
    expect(me.body.user.counts.favorites).toBe(1);

    const remove = await call(ctx.app, 'DELETE', `/api/favorites/${product.id}`, { token: buyer.token });
    expect([200, 204]).toContain(remove.status);
    const empty = await call(ctx.app, 'GET', '/api/favorites', { token: buyer.token });
    expect(empty.body.products).toHaveLength(0);
  });

  it('creates a conversation with product context and isolates it from other users', async () => {
    const seller = await registerUser(ctx.app, { seller: true });
    const buyer = await registerUser(ctx.app);
    const stranger = await registerUser(ctx.app);
    const product = await createListing(ctx.app, seller.token);

    const created = await call(ctx.app, 'POST', '/api/conversations', {
      token: buyer.token,
      body: { productId: product.id, body: 'Bonjour, la chaise est-elle toujours disponible ?' },
    });
    expect(created.status).toBeLessThan(300);
    const conversationId = created.body.conversationId ?? created.body.conversation?.id ?? created.body.id;
    expect(conversationId).toBeTruthy();

    const list = await call(ctx.app, 'GET', '/api/conversations', { token: buyer.token });
    expect(list.body.conversations).toHaveLength(1);
    expect(list.body.conversations[0].product.id).toBe(product.id);
    expect(list.body.conversations[0].role).toBe('buyer');

    const sellerList = await call(ctx.app, 'GET', '/api/conversations', { token: seller.token });
    expect(sellerList.body.conversations).toHaveLength(1);
    expect(sellerList.body.conversations[0].role).toBe('seller');
    expect(sellerList.body.conversations[0].unread).toBe(1);

    const forbidden = await call(ctx.app, 'GET', `/api/conversations/${conversationId}`, { token: stranger.token });
    expect(forbidden.status).toBe(403);

    const reply = await call(ctx.app, 'POST', `/api/conversations/${conversationId}/messages`, {
      token: seller.token,
      body: { body: 'Bonjour ! Oui, elle est disponible. Vous pouvez passer à l’atelier.' },
    });
    expect([200, 201]).toContain(reply.status);

    const thread = await call(ctx.app, 'GET', `/api/conversations/${conversationId}`, { token: buyer.token });
    expect(thread.status).toBe(200);
    expect(thread.body.conversation.messages.length).toBe(2);
    expect(thread.body.conversation.messages[1].isMine).toBe(false);

    const badMessage = await call(ctx.app, 'POST', `/api/conversations/${conversationId}/messages`, {
      token: buyer.token,
      body: { body: '' },
    });
    expect(badMessage.status).toBe(422);

    const html = await call(ctx.app, 'POST', `/api/conversations/${conversationId}/messages`, {
      token: buyer.token,
      body: { body: '<script>alert(1)</script>' },
    });
    expect([200, 201]).toContain(html.status);
    const stored = await ctx.db.prepare(`SELECT body FROM messages WHERE body LIKE '%script%'`).first<{ body: string }>();
    expect(stored?.body).toBe('<script>alert(1)</script>');
    expect(thread.headers.get('content-type')).toContain('application/json');
  });

  it('records reports and prevents duplicate open reports from the same user', async () => {
    const seller = await registerUser(ctx.app, { seller: true });
    const buyer = await registerUser(ctx.app);
    const product = await createListing(ctx.app, seller.token);

    const report = await call(ctx.app, 'POST', '/api/reports', {
      token: buyer.token,
      body: { productId: product.id, reason: 'misleading', details: 'Les photos ne correspondent pas à la description.' },
    });
    expect([200, 201]).toContain(report.status);

    const duplicate = await call(ctx.app, 'POST', '/api/reports', {
      token: buyer.token,
      body: { productId: product.id, reason: 'misleading' },
    });
    expect(duplicate.status).toBeGreaterThanOrEqual(400);

    const mine = await call(ctx.app, 'GET', '/api/reports/mine', { token: buyer.token });
    expect(mine.body.reports.length).toBeGreaterThan(0);

    const selfReport = await call(ctx.app, 'POST', '/api/reports', {
      token: seller.token,
      body: { productId: product.id, reason: 'other' },
    });
    expect(selfReport.status).toBeGreaterThanOrEqual(400);
  });
});
