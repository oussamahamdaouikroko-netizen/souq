import { beforeAll, describe, expect, it } from 'vitest';
import { call, createListing, createTestContext, registerUser, type TestContext } from './helpers';

let ctx: TestContext;

beforeAll(() => {
  ctx = createTestContext();
});

const delivery = {
  deliveryName: 'Amina Cherif',
  deliveryPhone: '0550112233',
  deliveryAddress: '12 rue Didouche Mourad',
  deliveryCity: 'Alger',
};

async function placeOrder(buyerToken: string, productId: string) {
  const response = await call(ctx.app, 'POST', '/api/orders', {
    token: buyerToken,
    body: { productId, paymentMethod: 'cod', ...delivery },
  });
  expect(response.status).toBe(201);
  return response.body.order;
}

describe('orders & reviews', () => {
  it('runs the full order lifecycle with role-specific transitions', async () => {
    const seller = await registerUser(ctx.app, { seller: true });
    const buyer = await registerUser(ctx.app);
    const product = await createListing(ctx.app, seller.token, { price: 42000 });

    const order = await placeOrder(buyer.token, product.id);
    expect(order.status).toBe('pending');
    expect(order.total).toBe(42000);
    expect(order.paymentStatus).toBe('unpaid');
    expect(order.items[0].title).toBe(product.title);

    const sold = await call(ctx.app, 'GET', `/api/products/${product.slug}`);
    expect(sold.status).toBe(404);

    const buyerCannotConfirm = await call(ctx.app, 'PATCH', `/api/orders/${order.id}/status`, {
      token: buyer.token,
      body: { status: 'confirmed' },
    });
    expect(buyerCannotConfirm.status).toBe(403);

    const confirmed = await call(ctx.app, 'PATCH', `/api/orders/${order.id}/status`, {
      token: seller.token,
      body: { status: 'confirmed' },
    });
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.order.status).toBe('confirmed');

    const shipped = await call(ctx.app, 'PATCH', `/api/orders/${order.id}/status`, {
      token: seller.token,
      body: { status: 'shipped' },
    });
    expect(shipped.body.order.status).toBe('shipped');

    const completed = await call(ctx.app, 'PATCH', `/api/orders/${order.id}/status`, {
      token: buyer.token,
      body: { status: 'completed' },
    });
    expect(completed.body.order.status).toBe('completed');
    expect(completed.body.order.paymentStatus).toBe('paid');

    const sellerView = await call(ctx.app, 'GET', '/api/orders?side=seller', { token: seller.token });
    expect(sellerView.body.orders).toHaveLength(1);
    const buyerView = await call(ctx.app, 'GET', '/api/orders?side=buyer', { token: buyer.token });
    expect(buyerView.body.orders).toHaveLength(1);
  });

  it('cancels a pending order and relists the item', async () => {
    const seller = await registerUser(ctx.app, { seller: true });
    const buyer = await registerUser(ctx.app);
    const product = await createListing(ctx.app, seller.token);
    const order = await placeOrder(buyer.token, product.id);

    const cancelled = await call(ctx.app, 'PATCH', `/api/orders/${order.id}/status`, {
      token: buyer.token,
      body: { status: 'cancelled' },
    });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.order.status).toBe('cancelled');

    const relisted = await call(ctx.app, 'GET', `/api/products/${product.slug}`);
    expect(relisted.status).toBe(200);
    expect(relisted.body.product.status).toBe('active');
  });

  it('only allows reviews after a completed order, once per order', async () => {
    const seller = await registerUser(ctx.app, { seller: true });
    const buyer = await registerUser(ctx.app);
    const product = await createListing(ctx.app, seller.token);
    const order = await placeOrder(buyer.token, product.id);

    const early = await call(ctx.app, 'POST', '/api/reviews', {
      token: buyer.token,
      body: { orderId: order.id, rating: 5, comment: 'Excellent objet, vendeur sérieux.' },
    });
    expect(early.status).toBe(403);

    await call(ctx.app, 'PATCH', `/api/orders/${order.id}/status`, { token: seller.token, body: { status: 'confirmed' } });
    await call(ctx.app, 'PATCH', `/api/orders/${order.id}/status`, { token: seller.token, body: { status: 'shipped' } });
    await call(ctx.app, 'PATCH', `/api/orders/${order.id}/status`, { token: buyer.token, body: { status: 'completed' } });

    const pendingBefore = await call(ctx.app, 'GET', '/api/reviews/pending', { token: buyer.token });
    expect(pendingBefore.body.pending.some((p: any) => p.orderId === order.id)).toBe(true);

    const review = await call(ctx.app, 'POST', '/api/reviews', {
      token: buyer.token,
      body: { orderId: order.id, rating: 5, comment: 'Excellent objet, vendeur sérieux.' },
    });
    expect(review.status).toBe(201);

    const duplicate = await call(ctx.app, 'POST', '/api/reviews', {
      token: buyer.token,
      body: { orderId: order.id, rating: 1, comment: 'Deuxième avis interdit.' },
    });
    expect(duplicate.status).toBe(409);

    const pendingAfter = await call(ctx.app, 'GET', '/api/reviews/pending', { token: buyer.token });
    expect(pendingAfter.body.pending.some((p: any) => p.orderId === order.id)).toBe(false);

    const sellerReviews = await call(ctx.app, 'GET', '/api/seller/reviews', { token: seller.token });
    expect(sellerReviews.body.reviews).toHaveLength(1);
    expect(sellerReviews.body.reviews[0].rating).toBe(5);

    const reviewId = sellerReviews.body.reviews[0].id;
    const response = await call(ctx.app, 'POST', `/api/reviews/${reviewId}/respond`, {
      token: seller.token,
      body: { response: 'Merci beaucoup, ravi que la pièce vous plaise !' },
    });
    expect(response.status).toBe(200);

    const twice = await call(ctx.app, 'POST', `/api/reviews/${reviewId}/respond`, {
      token: seller.token,
      body: { response: 'Une deuxième réponse.' },
    });
    expect(twice.status).toBe(409);

    const buyerCannotRespond = await call(ctx.app, 'POST', `/api/reviews/${reviewId}/respond`, {
      token: buyer.token,
      body: { response: 'Je ne suis pas le vendeur.' },
    });
    expect(buyerCannotRespond.status).toBe(403);

    const storeReviews = await call(ctx.app, 'GET', `/api/products/${product.slug}/reviews`);
    expect(storeReviews.status).toBe(200);
  });

  it('blocks buying your own listing and unavailable items', async () => {
    const seller = await registerUser(ctx.app, { seller: true });
    const buyer = await registerUser(ctx.app);
    const product = await createListing(ctx.app, seller.token);

    const own = await call(ctx.app, 'POST', '/api/orders', {
      token: seller.token,
      body: { productId: product.id, ...delivery },
    });
    expect(own.status).toBe(400);

    await call(ctx.app, 'POST', '/api/orders', { token: buyer.token, body: { productId: product.id, ...delivery } });
    const otherBuyer = await registerUser(ctx.app);
    const alreadySold = await call(ctx.app, 'POST', '/api/orders', {
      token: otherBuyer.token,
      body: { productId: product.id, ...delivery },
    });
    expect(alreadySold.status).toBe(409);
  });

  it('isolates orders between users', async () => {
    const seller = await registerUser(ctx.app, { seller: true });
    const buyer = await registerUser(ctx.app);
    const stranger = await registerUser(ctx.app);
    const product = await createListing(ctx.app, seller.token);
    const order = await placeOrder(buyer.token, product.id);

    const forbidden = await call(ctx.app, 'GET', `/api/orders/${order.id}`, { token: stranger.token });
    expect(forbidden.status).toBe(403);

    const forbiddenStatus = await call(ctx.app, 'PATCH', `/api/orders/${order.id}/status`, {
      token: stranger.token,
      body: { status: 'cancelled' },
    });
    expect(forbiddenStatus.status).toBe(403);
  });
});
