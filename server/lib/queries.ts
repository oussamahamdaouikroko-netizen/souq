import type { D1DatabaseLike } from './db';
import { escapeLike } from './core';
import { CONDITIONS } from '../../shared/constants';

export interface ProductRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  price_dzd: number;
  is_negotiable: number;
  condition: string;
  brand: string | null;
  city: string;
  wilaya: string;
  status: string;
  is_featured: number;
  is_demo: number;
  view_count: number;
  favorite_count: number;
  contact_preference: string;
  published_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
  seller_id: string;
  store_id: string | null;
  category_id: string;
  subcategory_id: string | null;
  cat_slug: string;
  cat_en: string;
  cat_fr: string;
  cat_ar: string;
  sub_slug: string | null;
  sub_en: string | null;
  sub_fr: string | null;
  sub_ar: string | null;
  store_slug: string | null;
  store_name: string | null;
  store_rating: number | null;
  store_rating_count: number | null;
  store_verified: number | null;
  store_city: string | null;
  seller_name: string | null;
  seller_avatar: string | null;
  primary_image: string | null;
  review_avg?: number | null;
  review_count?: number | null;
}

export const PRODUCT_SELECT = `
  SELECT p.*,
    c.slug AS cat_slug, c.name_en AS cat_en, c.name_fr AS cat_fr, c.name_ar AS cat_ar,
    sc.slug AS sub_slug, sc.name_en AS sub_en, sc.name_fr AS sub_fr, sc.name_ar AS sub_ar,
    st.slug AS store_slug, st.name AS store_name, st.rating_avg AS store_rating,
    st.rating_count AS store_rating_count, st.is_verified AS store_verified, st.city AS store_city,
    up.full_name AS seller_name, up.avatar_url AS seller_avatar,
    (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.sort_order ASC, pi.created_at ASC LIMIT 1) AS primary_image
  FROM products p
  JOIN categories c ON c.id = p.category_id
  LEFT JOIN subcategories sc ON sc.id = p.subcategory_id
  LEFT JOIN seller_stores st ON st.id = p.store_id
  LEFT JOIN user_profiles up ON up.user_id = p.seller_id
`;

export function mapProduct(row: ProductRow, extra: Record<string, unknown> = {}) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    price: row.price_dzd,
    isNegotiable: row.is_negotiable === 1,
    condition: row.condition,
    brand: row.brand,
    city: row.city,
    wilaya: row.wilaya,
    status: row.status,
    isFeatured: row.is_featured === 1,
    isDemo: row.is_demo === 1,
    viewCount: row.view_count,
    favoriteCount: row.favorite_count,
    contactPreference: row.contact_preference,
    publishedAt: row.published_at,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    category: {
      id: row.category_id,
      slug: row.cat_slug,
      name: { en: row.cat_en, fr: row.cat_fr, ar: row.cat_ar },
    },
    subcategory: row.subcategory_id
      ? {
          id: row.subcategory_id,
          slug: row.sub_slug,
          name: { en: row.sub_en, fr: row.sub_fr, ar: row.sub_ar },
        }
      : null,
    seller: {
      id: row.seller_id,
      name: row.seller_name ?? 'Seller',
      avatar: row.seller_avatar,
      storeSlug: row.store_slug,
      storeName: row.store_name,
      rating: row.store_rating ?? 0,
      ratingCount: row.store_rating_count ?? 0,
      verified: row.store_verified === 1,
      city: row.store_city,
    },
    primaryImage: row.primary_image,
    images: [] as { url: string; alt: string | null }[],
    isFavorite: false,
    ...extra,
  };
}

export type ProductDTO = ReturnType<typeof mapProduct>;

export async function attachImages(db: D1DatabaseLike, products: ProductDTO[]) {
  if (!products.length) return products;
  const ids = products.map((p) => p.id);
  const placeholders = ids.map(() => '?').join(',');
  const { results } = await db
    .prepare(
      `SELECT product_id, url, alt, sort_order FROM product_images
       WHERE product_id IN (${placeholders}) ORDER BY sort_order ASC, created_at ASC`,
    )
    .bind(...ids)
    .all<{ product_id: string; url: string; alt: string | null }>();
  const map = new Map<string, { url: string; alt: string | null }[]>();
  for (const row of results) {
    const list = map.get(row.product_id) ?? [];
    list.push({ url: row.url, alt: row.alt });
    map.set(row.product_id, list);
  }
  for (const p of products) {
    p.images = map.get(p.id) ?? (p.primaryImage ? [{ url: p.primaryImage, alt: p.title }] : []);
    if (!p.primaryImage && p.images[0]) p.primaryImage = p.images[0].url;
  }
  return products;
}

export async function attachFavoriteState(
  db: D1DatabaseLike,
  products: ProductDTO[],
  userId: string | null,
) {
  if (!userId || !products.length) return products;
  const placeholders = products.map(() => '?').join(',');
  const { results } = await db
    .prepare(`SELECT product_id FROM favorites WHERE user_id = ? AND product_id IN (${placeholders})`)
    .bind(userId, ...products.map((p) => p.id))
    .all<{ product_id: string }>();
  const set = new Set(results.map((r) => r.product_id));
  for (const p of products) p.isFavorite = set.has(p.id);
  return products;
}

export interface ListProductsParams {
  q?: string;
  category?: string;
  subcategory?: string;
  categoryId?: string;
  conditions?: string[];
  minPrice?: number;
  maxPrice?: number;
  wilaya?: string;
  city?: string;
  sellerId?: string;
  storeSlug?: string;
  featured?: boolean;
  negotiable?: boolean;
  status?: string[]; // defaults to active
  sort?: string;
  page: number;
  limit: number;
  includeDemo?: boolean;
}

export async function listProducts(db: D1DatabaseLike, params: ListProductsParams) {
  const where: string[] = ['p.deleted_at IS NULL'];
  const binds: unknown[] = [];

  const statuses = params.status?.length ? params.status : ['active'];
  where.push(`p.status IN (${statuses.map(() => '?').join(',')})`);
  binds.push(...statuses);

  if (params.q) {
    const like = `%${escapeLike(params.q.toLowerCase())}%`;
    where.push(
      `(lower(p.title) LIKE ? ESCAPE '\\' OR lower(p.description) LIKE ? ESCAPE '\\' OR lower(COALESCE(p.brand,'')) LIKE ? ESCAPE '\\' OR lower(c.name_en) LIKE ? ESCAPE '\\' OR lower(c.name_fr) LIKE ? ESCAPE '\\')`,
    );
    binds.push(like, like, like, like, like);
  }
  if (params.categoryId) {
    where.push('p.category_id = ?');
    binds.push(params.categoryId);
  } else if (params.category) {
    where.push('c.slug = ?');
    binds.push(params.category);
  }
  if (params.subcategory) {
    where.push('sc.slug = ?');
    binds.push(params.subcategory);
  }
  if (params.conditions?.length) {
    const valid = params.conditions.filter((c) => (CONDITIONS as readonly string[]).includes(c));
    if (valid.length) {
      where.push(`p.condition IN (${valid.map(() => '?').join(',')})`);
      binds.push(...valid);
    }
  }
  if (typeof params.minPrice === 'number' && Number.isFinite(params.minPrice)) {
    where.push('p.price_dzd >= ?');
    binds.push(Math.floor(params.minPrice));
  }
  if (typeof params.maxPrice === 'number' && Number.isFinite(params.maxPrice)) {
    where.push('p.price_dzd <= ?');
    binds.push(Math.floor(params.maxPrice));
  }
  if (params.wilaya) {
    where.push('p.wilaya = ?');
    binds.push(params.wilaya);
  }
  if (params.city) {
    where.push('p.city = ?');
    binds.push(params.city);
  }
  if (params.sellerId) {
    where.push('p.seller_id = ?');
    binds.push(params.sellerId);
  }
  if (params.storeSlug) {
    where.push('st.slug = ?');
    binds.push(params.storeSlug);
  }
  if (params.featured) where.push('p.is_featured = 1');
  if (params.negotiable) where.push('p.is_negotiable = 1');

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const orderMap: Record<string, string> = {
    newest: 'p.published_at DESC, p.created_at DESC',
    oldest: 'p.published_at ASC, p.created_at ASC',
    price_asc: 'p.price_dzd ASC',
    price_desc: 'p.price_dzd DESC',
    popular: '(p.view_count + p.favorite_count * 4) DESC, p.published_at DESC',
    rating: 'COALESCE(st.rating_avg, 0) DESC, st.rating_count DESC',
  };
  const orderBy = orderMap[params.sort ?? 'newest'] ?? orderMap.newest;

  const totalRow = await db
    .prepare(
      `SELECT COUNT(*) AS total FROM products p
        JOIN categories c ON c.id = p.category_id
   LEFT JOIN subcategories sc ON sc.id = p.subcategory_id
   LEFT JOIN seller_stores st ON st.id = p.store_id ${whereSql}`,
    )
    .bind(...binds)
    .first<{ total: number }>();
  const total = Number(totalRow?.total ?? 0);

  const { results } = await db
    .prepare(`${PRODUCT_SELECT} ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
    .bind(...binds, params.limit, (params.page - 1) * params.limit)
    .all<ProductRow>();

  const items = results.map((r) => mapProduct(r));
  await attachImages(db, items);
  return { items, total, page: params.page, limit: params.limit, totalPages: Math.max(1, Math.ceil(total / params.limit)) };
}

export async function getProductDetail(db: D1DatabaseLike, key: string) {
  const row = await db
    .prepare(`${PRODUCT_SELECT} WHERE p.deleted_at IS NULL AND (p.slug = ? OR p.id = ?)`)
    .bind(key, key)
    .first<ProductRow>();
  if (!row) return null;
  const product = mapProduct(row);
  const images = await db
    .prepare(`SELECT url, alt FROM product_images WHERE product_id = ? ORDER BY sort_order ASC, created_at ASC`)
    .bind(row.id)
    .all<{ url: string; alt: string | null }>();
  product.images = images.results.length
    ? images.results
    : product.primaryImage
      ? [{ url: product.primaryImage, alt: product.title }]
      : [];
  const reviewAgg = await db
    .prepare(`SELECT AVG(rating) AS avg, COUNT(*) AS count FROM reviews WHERE product_id = ? AND status = 'published'`)
    .bind(row.id)
    .first<{ avg: number | null; count: number }>();
  return {
    ...product,
    reviews: { average: reviewAgg?.avg ? Number(reviewAgg.avg) : 0, count: reviewAgg?.count ?? 0 },
  };
}

export async function reviewsForProduct(db: D1DatabaseLike, productId: string, limit = 20) {
  const { results } = await db
    .prepare(
      `SELECT r.id, r.rating, r.comment, r.seller_response, r.created_at, up.full_name AS buyer_name
         FROM reviews r LEFT JOIN user_profiles up ON up.user_id = r.buyer_id
        WHERE r.product_id = ? AND r.status = 'published'
        ORDER BY r.created_at DESC LIMIT ?`,
    )
    .bind(productId, limit)
    .all<{
      id: string;
      rating: number;
      comment: string | null;
      seller_response: string | null;
      created_at: string;
      buyer_name: string | null;
    }>();
  return results.map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    sellerResponse: r.seller_response,
    createdAt: r.created_at,
    buyerName: r.buyer_name ?? 'Buyer',
  }));
}

export async function recalcStoreRating(db: D1DatabaseLike, sellerId: string) {
  const agg = await db
    .prepare(`SELECT AVG(rating) AS avg, COUNT(*) AS count FROM reviews WHERE seller_id = ? AND status = 'published'`)
    .bind(sellerId)
    .first<{ avg: number | null; count: number }>();
  await db
    .prepare(`UPDATE seller_stores SET rating_avg = ?, rating_count = ?, updated_at = ? WHERE user_id = ?`)
    .bind(agg?.avg ? Number(agg.avg.toFixed(2)) : 0, agg?.count ?? 0, new Date().toISOString(), sellerId)
    .run();
}

export async function notify(
  db: D1DatabaseLike,
  userId: string,
  type: string,
  title: string,
  body?: string | null,
  link?: string | null,
) {
  await db
    .prepare(
      `INSERT INTO notifications (id, user_id, type, title, body, link, created_at) VALUES (?,?,?,?,?,?,?)`,
    )
    .bind(`ntf_${crypto.randomUUID().replace(/-/g, '')}`, userId, type, title, body ?? null, link ?? null, new Date().toISOString())
    .run();
}
