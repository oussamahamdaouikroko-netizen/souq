import { beforeAll, describe, expect, it } from 'vitest';
import { call, createListing, createTestContext, registerUser, type TestContext } from './helpers';

let ctx: TestContext;

beforeAll(() => {
  ctx = createTestContext();
});

describe('catalogue public', () => {
  it('exposes a health endpoint and a sitemap', async () => {
    const health = await call(ctx.app, 'GET', '/api/health');
    expect(health.status).toBe(200);
    expect(health.body.ok).toBe(true);

    const sitemap = await ctx.app.request('http://localhost/sitemap.xml');
    expect(sitemap.status).toBe(200);
    expect(sitemap.headers.get('content-type')).toContain('xml');
    expect(await sitemap.text()).toContain('<urlset');
  });

  it('returns the seeded categories with subcategories', async () => {
    const response = await call(ctx.app, 'GET', '/api/categories');
    expect(response.status).toBe(200);
    expect(response.body.categories.length).toBe(3);
    for (const category of response.body.categories) {
      expect(category.subcategories.length).toBeGreaterThan(0);
      expect(typeof category.productCount).toBe('number');
    }
  });

  it('creates listings, filters, sorts and paginates them', async () => {
    const seller = await registerUser(ctx.app, { seller: true });
    await createListing(ctx.app, seller.token, { title: 'Machine à écrire Olivetti Lettera 32', price: 32000, condition: 'good' });
    await createListing(ctx.app, seller.token, { title: 'Table basse en noyer massif 1958', price: 95000, condition: 'excellent' });

    const all = await call(ctx.app, 'GET', '/api/products?limit=50');
    expect(all.status).toBe(200);
    expect(all.body.pagination.total).toBe(2);

    const byPrice = await call(ctx.app, 'GET', '/api/products?sort=price_asc&limit=50');
    expect(byPrice.body.products[0].price).toBeLessThan(byPrice.body.products[1].price);

    const filtered = await call(ctx.app, 'GET', '/api/products?minPrice=40000&limit=50');
    expect(filtered.body.products).toHaveLength(1);
    expect(filtered.body.products[0].price).toBe(95000);

    const searched = await call(ctx.app, 'GET', '/api/products?q=olivetti');
    expect(searched.body.products).toHaveLength(1);
    expect(searched.body.products[0].title).toContain('Olivetti');

    const page = await call(ctx.app, 'GET', '/api/products?limit=1&page=2');
    expect(page.body.products).toHaveLength(1);
    expect(page.body.pagination.totalPages).toBe(2);
  });

  it('rejects invalid filters instead of failing', async () => {
    const response = await call(ctx.app, 'GET', '/api/products?sort=DROP%20TABLE');
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.products)).toBe(true);
  });

  it('serves product details, reviews and similar listings', async () => {
    const seller = await registerUser(ctx.app, { seller: true });
    const product = await createListing(ctx.app, seller.token);
    const detail = await call(ctx.app, 'GET', `/api/products/${product.slug}`);
    expect(detail.status).toBe(200);
    expect(detail.body.product.title).toBe(product.title);
    expect(detail.body.product.images.length).toBe(1);

    const reviews = await call(ctx.app, 'GET', `/api/products/${product.slug}/reviews`);
    expect(reviews.status).toBe(200);
    expect(Array.isArray(reviews.body.reviews)).toBe(true);

    const similar = await call(ctx.app, 'GET', `/api/products/${product.slug}/similar`);
    expect(similar.status).toBe(200);

    const missing = await call(ctx.app, 'GET', '/api/products/does-not-exist');
    expect(missing.status).toBe(404);
  });

  it('hides deleted listings from the public catalogue', async () => {
    const seller = await registerUser(ctx.app, { seller: true });
    const product = await createListing(ctx.app, seller.token);
    const removed = await call(ctx.app, 'DELETE', `/api/products/${product.id}`, { token: seller.token });
    expect(removed.status).toBe(200);
    const detail = await call(ctx.app, 'GET', `/api/products/${product.slug}`);
    expect(detail.status).toBe(404);
    const mine = await call(ctx.app, 'GET', '/api/seller/products', { token: seller.token });
    expect(mine.body.products.some((p: any) => p.id === product.id)).toBe(false);
  });

  it('validates newsletter subscriptions and contact messages', async () => {
    const badNewsletter = await call(ctx.app, 'POST', '/api/newsletter', { body: { email: 'not-an-email' } });
    expect(badNewsletter.status).toBe(422);

    const newsletter = await call(ctx.app, 'POST', '/api/newsletter', {
      headers: { 'x-forwarded-for': '10.9.9.9' },
      body: { email: 'curieux@souq.dz' },
    });
    expect(newsletter.status).toBe(200);

    const contact = await call(ctx.app, 'POST', '/api/contact', {
      headers: { 'x-forwarded-for': '10.9.9.8' },
      body: { name: 'Nadia', email: 'nadia@souq.dz', subject: 'Question livraison', message: 'Bonjour, comment organiser une remise en main propre à Oran ?' },
    });
    expect(contact.status).toBe(201);

    const badContact = await call(ctx.app, 'POST', '/api/contact', {
      headers: { 'x-forwarded-for': '10.9.9.7' },
      body: { name: 'N', email: 'nope', subject: 'x', message: 'court' },
    });
    expect(badContact.status).toBe(422);
  });

  it('rate limits contact spam', async () => {
    let last = 0;
    for (let i = 0; i < 8; i++) {
      const response = await call(ctx.app, 'POST', '/api/contact', {
        headers: { 'x-forwarded-for': '10.9.9.6' },
        body: { name: 'Spam', email: 'spam@souq.dz', subject: 'Spam test', message: 'Ceci est un message de test suffisamment long.' },
      });
      last = response.status;
    }
    expect(last).toBe(429);
  });

  it('exposes public settings without secrets', async () => {
    const response = await call(ctx.app, 'GET', '/api/settings/public');
    expect(response.status).toBe(200);
    expect(JSON.stringify(response.body)).not.toContain('secret');
  });
});
