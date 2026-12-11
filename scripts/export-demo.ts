/**
 * Dumps the public catalog of a running SOUQ server into a static snapshot used
 * by the GitHub Pages build (`web/public/demo/catalog.json`).
 *
 * Usage:
 *   npm run db:migrate && npm run db:seed
 *   NODE_ENV=production PORT=8787 npm start   # in another terminal
 *   npm run demo:export
 *
 * Everything exported here is demo data from the seed script; the snapshot is
 * read-only and never contains sessions, orders or private messages.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const BASE = (process.env.DEMO_API_BASE ?? 'http://127.0.0.1:8787').replace(/\/+$/, '');
const OUT = 'web/public/demo/catalog.json';

async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${BASE}${path}`, { headers: { 'X-Requested-With': 'souq-demo-export' } });
  if (!response.ok) throw new Error(`GET ${path} → ${response.status} ${await response.text()}`);
  return (await response.json()) as T;
}

async function main() {
  const health = await get<{ ok?: boolean }>('/api/health').catch(() => null);
  if (!health) throw new Error(`No SOUQ API on ${BASE}. Start it with: NODE_ENV=production PORT=8787 npm start`);

  console.log('→ categories, settings, stats');
  const [{ categories }, { settings }, stats] = await Promise.all([
    get<{ categories: any[] }>('/api/categories'),
    get<{ settings: Record<string, unknown> }>('/api/settings/public'),
    get<Record<string, unknown>>('/api/marketplace/stats'),
  ]);

  console.log('→ products (60 per page)');
  const products: any[] = [];
  for (let page = 1; page <= 20; page++) {
    const data = await get<{ products: any[]; pagination: { totalPages: number } }>(
      `/api/products?limit=60&sort=newest&page=${page}`,
    );
    products.push(...data.products);
    if (page >= data.pagination.totalPages) break;
  }
  console.log(`   ${products.length} listings`);

  console.log('→ product details, similar listings, reviews');
  const details: Record<string, unknown> = {};
  const similar: Record<string, unknown[]> = {};
  const reviews: Record<string, unknown[]> = {};
  for (const product of products) {
    const { product: detail } = await get<{ product: unknown }>(`/api/products/${product.slug}`);
    details[product.slug] = detail;
    similar[product.slug] = (await get<{ products: unknown[] }>(`/api/products/${product.slug}/similar`)).products;
    reviews[product.slug] = (await get<{ reviews: unknown[] }>(`/api/products/${product.slug}/reviews`)).reviews;
  }

  console.log('→ stores');
  const { stores } = await get<{ stores: any[] }>('/api/stores?limit=24');
  const storeDetails: Record<string, unknown> = {};
  for (const store of stores) {
    storeDetails[store.slug] = await get(`/api/stores/${store.slug}`);
  }

  const catalog = {
    generatedAt: new Date().toISOString(),
    source: 'SOUQ demo seed data — read-only snapshot for the GitHub Pages preview',
    categories,
    settings,
    stats,
    products,
    details,
    similar,
    reviews,
    stores,
    storeDetails,
  };

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(catalog));
  const kb = (Buffer.byteLength(JSON.stringify(catalog)) / 1024).toFixed(1);
  console.log(`✓ ${OUT} — ${products.length} listings / ${stores.length} stores / ${kb} KB`);
}

main().catch((error) => {
  console.error('✗', error instanceof Error ? error.message : error);
  process.exit(1);
});
