/**
 * Read-only snapshot backend for the static GitHub Pages build.
 *
 * `scripts/export-demo.ts` dumps the public catalog from a seeded SOUQ server
 * into `web/public/demo/catalog.json`. When the site is served from github.io
 * without VITE_API_BASE_URL, GET requests are answered from that snapshot so
 * visitors can browse real listings, stores and reviews. Every write action is
 * rejected: accounts, messaging, orders and admin need the real API.
 */
import { ApiError } from './api-error';
import { asset } from './asset';

type Query = Record<string, string | number | boolean | undefined | null>;
type Json = any;

interface DemoCatalog {
  generatedAt: string;
  source: string;
  categories: Json[];
  settings: Record<string, unknown>;
  stats: Json;
  products: Json[];
  details: Record<string, Json>;
  similar: Record<string, Json[]>;
  reviews: Record<string, Json[]>;
  stores: Json[];
  storeDetails: Record<string, Json>;
}

let cache: Promise<DemoCatalog> | null = null;

function load(): Promise<DemoCatalog> {
  if (!cache) {
    cache = fetch(asset('/demo/catalog.json'), { cache: 'force-cache' }).then(async (response) => {
      if (!response.ok) throw new ApiError(503, 'Aperçu statique indisponible.');
      return (await response.json()) as DemoCatalog;
    });
  }
  return cache;
}

const num = (value: unknown): number | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

const flag = (value: unknown) => value === true || value === '1' || value === 1 || value === 'true';

function matchesQuery(product: Json, terms: string[]): boolean {
  if (!terms.length) return true;
  const haystack = [
    product.title,
    product.description,
    product.brand,
    product.category?.name?.en,
    product.category?.name?.fr,
    product.category?.name?.ar,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

function listProducts(catalog: DemoCatalog, query: Query) {
  const conditions = String(query.condition ?? query.conditions ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const terms = String(query.q ?? '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const minPrice = num(query.minPrice);
  const maxPrice = num(query.maxPrice);
  const category = typeof query.category === 'string' ? query.category : undefined;
  const subcategory = typeof query.subcategory === 'string' ? query.subcategory : undefined;
  const city = typeof query.city === 'string' ? query.city : undefined;
  const wilaya = typeof query.wilaya === 'string' ? query.wilaya : undefined;
  const seller = typeof query.seller === 'string' ? query.seller : undefined;
  const store = typeof query.store === 'string' ? query.store : undefined;

  /** Matches the filters accepted by GET /api/products. */
  const filtered = catalog.products.filter((p) => {
    if (p.status !== 'active') return false;
    if (category && p.category?.slug !== category) return false;
    if (subcategory && p.subcategory?.slug !== subcategory) return false;
    if (conditions.length && !conditions.includes(p.condition)) return false;
    if (minPrice !== undefined && p.price < minPrice) return false;
    if (maxPrice !== undefined && p.price > maxPrice) return false;
    if (city && p.city !== city) return false;
    if (wilaya && p.wilaya !== wilaya) return false;
    if (seller && p.seller?.id !== seller) return false;
    if (store && p.seller?.storeSlug !== store) return false;
    if (flag(query.featured) && !p.isFeatured) return false;
    if (flag(query.negotiable) && !p.isNegotiable) return false;
    return matchesQuery(p, terms);
  });

  /** Same ordering rules as the API's order map. */
  const sort = String(query.sort ?? 'newest');
  const sorted = [...filtered].sort((a, b) => {
    switch (sort) {
      case 'price_asc':
        return a.price - b.price;
      case 'price_desc':
        return b.price - a.price;
      case 'popular':
        return b.viewCount + b.favoriteCount * 4 - (a.viewCount + a.favoriteCount * 4);
      case 'rating':
        return (b.seller?.rating ?? 0) - (a.seller?.rating ?? 0);
      case 'oldest':
        return String(a.publishedAt ?? a.createdAt).localeCompare(String(b.publishedAt ?? b.createdAt));
      default:
        return String(b.publishedAt ?? b.createdAt).localeCompare(String(a.publishedAt ?? a.createdAt));
    }
  });

  const limit = Math.min(96, Math.max(1, num(query.limit) ?? 24));
  const page = Math.max(1, num(query.page) ?? 1);
  const total = sorted.length;
  return {
    products: sorted.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

function categoryDetail(catalog: DemoCatalog, slug: string) {
  const category = catalog.categories.find((c) => c.slug === slug);
  if (!category) throw new ApiError(404, 'Category not found');
  const items = catalog.products.filter((p) => p.category?.slug === slug && p.status === 'active');
  const prices = items.map((p) => p.price);
  return {
    category,
    stats: {
      total: items.length,
      minPrice: prices.length ? Math.min(...prices) : 0,
      maxPrice: prices.length ? Math.max(...prices) : 0,
    },
  };
}

function suggestions(catalog: DemoCatalog, query: Query) {
  const raw = String(query.q ?? '').trim().toLowerCase();
  if (raw.length < 2) return { suggestions: [] };
  const products = catalog.products
    .filter((p) => String(p.title).toLowerCase().includes(raw))
    .slice(0, 6)
    .map((p) => ({ type: 'product', label: p.title, href: `/product/${p.slug}`, price: p.price }));
  const cats = catalog.categories
    .filter((c) => Object.values(c.name ?? {}).some((n) => String(n).toLowerCase().includes(raw)))
    .slice(0, 3)
    .map((c) => ({ type: 'category', label: c.name?.fr ?? c.name?.en, name: c.name, href: `/category/${c.slug}` }));
  return { suggestions: [...cats, ...products] };
}

export async function demoGet<T>(path: string, query: Query): Promise<T> {
  const catalog = await load();
  const clean = path.replace(/\/+$/, '');

  if (clean === '/auth/me') throw new ApiError(401, 'Aperçu statique : connexion indisponible.');
  if (clean === '/categories') return { categories: catalog.categories } as T;
  if (clean === '/settings/public') return { settings: catalog.settings } as T;
  if (clean === '/marketplace/stats') return catalog.stats as T;
  if (clean === '/suggest') return suggestions(catalog, query) as T;
  if (clean === '/products') return listProducts(catalog, query) as T;
  if (clean === '/stores') {
    const limit = Math.min(24, Math.max(1, num(query.limit) ?? 8));
    return { stores: catalog.stores.slice(0, limit) } as T;
  }

  const categoryMatch = clean.match(/^\/categories\/([^/]+)$/);
  if (categoryMatch) return categoryDetail(catalog, decodeURIComponent(categoryMatch[1])) as T;

  const storeMatch = clean.match(/^\/stores\/([^/]+)$/);
  if (storeMatch) {
    const detail = catalog.storeDetails[decodeURIComponent(storeMatch[1])];
    if (!detail) throw new ApiError(404, 'Seller not found');
    return detail as T;
  }

  const productMatch = clean.match(/^\/products\/([^/]+)(\/similar|\/reviews)?$/);
  if (productMatch) {
    const key = decodeURIComponent(productMatch[1]);
    const sub = productMatch[2];
    const summary = catalog.products.find((p) => p.slug === key || p.id === key);
    const detail = catalog.details[key] ?? (summary ? catalog.details[summary.slug] : undefined);
    if (!detail) throw new ApiError(404, 'Product not found');
    if (sub === '/similar') return { products: catalog.similar[key] ?? [] } as T;
    if (sub === '/reviews') return { reviews: catalog.reviews[key] ?? [] } as T;
    return { product: detail } as T;
  }

  throw new ApiError(404, `Aperçu statique : ${clean} n’est pas disponible hors ligne.`);
}
