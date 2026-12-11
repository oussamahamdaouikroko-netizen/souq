import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { demoGet } from '../web/src/lib/demo-api';

const catalog = readFileSync('web/public/demo/catalog.json', 'utf8');

beforeAll(() => {
  globalThis.fetch = (async () => new Response(catalog, { status: 200 })) as typeof fetch;
});

describe('GitHub Pages demo backend', () => {
  it('serves the public catalog with pagination', async () => {
    const data = await demoGet<any>('/products', { limit: 24, sort: 'newest' });
    expect(data.products.length).toBe(24);
    expect(data.pagination.total).toBeGreaterThan(0);
    expect(data.pagination.totalPages).toBe(Math.ceil(data.pagination.total / 24));
  });

  it('filters by category slug, price range and condition', async () => {
    const all = await demoGet<any>('/categories', {});
    const category = all.categories[0];
    const data = await demoGet<any>('/products', {
      category: category.slug,
      minPrice: 1000,
      maxPrice: 500000,
      condition: 'used',
      limit: 60,
    });
    for (const product of data.products) {
      expect(product.category.slug).toBe(category.slug);
      expect(product.price).toBeGreaterThanOrEqual(1000);
      expect(product.price).toBeLessThanOrEqual(500000);
      expect(product.condition).toBe('used');
    }
  });

  it('serves product details, reviews and stores', async () => {
    const list = await demoGet<any>('/products', { limit: 1 });
    const slug = list.products[0].slug;
    const detail = await demoGet<any>(`/products/${slug}`, {});
    expect(detail.product.slug).toBe(slug);
    const reviews = await demoGet<any>(`/products/${slug}/reviews`, {});
    expect(Array.isArray(reviews.reviews)).toBe(true);
    const stores = await demoGet<any>('/stores', { limit: 24 });
    expect(stores.stores.length).toBeGreaterThan(0);
    const store = await demoGet<any>(`/stores/${stores.stores[0].slug}`, {});
    expect(store.store.slug).toBe(stores.stores[0].slug);
  });

  it('rejects unknown resources and sessions', async () => {
    await expect(demoGet('/products/does-not-exist', {})).rejects.toMatchObject({ status: 404 });
    await expect(demoGet('/auth/me', {})).rejects.toMatchObject({ status: 401 });
  });
});
