import { Hono } from 'hono';
import type { HonoEnv } from '../lib/context';
import { currentUser, deps } from '../lib/context';
import { notFound } from '../lib/errors';
import { nowIso, pageParams, parseJson } from '../lib/core';
import {
  attachFavoriteState,
  getProductDetail,
  listProducts,
  mapProduct,
  PRODUCT_SELECT,
  reviewsForProduct,
  attachImages,
  type ProductRow,
} from '../lib/queries';
import { sha256Hex } from '../lib/security';
import { checkRateLimit } from '../lib/rate-limit';
import { getCookie } from 'hono/cookie';
import { newId } from '../lib/core';
import { z } from 'zod';

export const catalogRoutes = new Hono<HonoEnv>();

async function expireListings(db: HonoEnv['Variables']['deps']['db']) {
  await db
    .prepare(`UPDATE products SET status = 'expired', updated_at = ? WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at < ?`)
    .bind(nowIso(), nowIso())
    .run();
}

catalogRoutes.get('/categories', async (c) => {
  const { db } = deps(c);
  const { results: cats } = await db
    .prepare(`SELECT * FROM categories WHERE is_active = 1 AND deleted_at IS NULL ORDER BY sort_order ASC, name_en ASC`)
    .all<Record<string, any>>();
  const { results: subs } = await db
    .prepare(`SELECT * FROM subcategories WHERE is_active = 1 ORDER BY sort_order ASC, name_en ASC`)
    .all<Record<string, any>>();
  const { results: counts } = await db
    .prepare(
      `SELECT category_id, COUNT(*) AS total FROM products WHERE status = 'active' AND deleted_at IS NULL GROUP BY category_id`,
    )
    .all<{ category_id: string; total: number }>();
  const countMap = new Map(counts.map((r) => [r.category_id, Number(r.total)]));
  const subMap = new Map<string, any[]>();
  for (const s of subs) {
    const list = subMap.get(s.category_id) ?? [];
    list.push({
      id: s.id,
      categoryId: s.category_id,
      slug: s.slug,
      name: { en: s.name_en, fr: s.name_fr, ar: s.name_ar },
      sortOrder: s.sort_order,
      isActive: s.is_active === 1,
    });
    subMap.set(s.category_id, list);
  }
  return c.json({
    categories: cats.map((cat) => ({
      id: cat.id,
      slug: cat.slug,
      name: { en: cat.name_en, fr: cat.name_fr, ar: cat.name_ar },
      icon: cat.icon,
      imageUrl: cat.image_url,
      sortOrder: cat.sort_order,
      isActive: cat.is_active === 1,
      productCount: countMap.get(cat.id) ?? 0,
      subcategories: subMap.get(cat.id) ?? [],
    })),
  });
});

catalogRoutes.get('/categories/:slug', async (c) => {
  const { db } = deps(c);
  const slug = c.req.param('slug');
  const cat = await db
    .prepare(`SELECT * FROM categories WHERE slug = ? AND deleted_at IS NULL`)
    .bind(slug)
    .first<Record<string, any>>();
  if (!cat) throw notFound('Category');
  const { results: subs } = await db
    .prepare(`SELECT * FROM subcategories WHERE category_id = ? AND is_active = 1 ORDER BY sort_order ASC, name_en ASC`)
    .bind(cat.id)
    .all<Record<string, any>>();
  const stats = await db
    .prepare(
      `SELECT COUNT(*) AS total, MIN(price_dzd) AS min_price, MAX(price_dzd) AS max_price
         FROM products WHERE category_id = ? AND status = 'active' AND deleted_at IS NULL`,
    )
    .bind(cat.id)
    .first<{ total: number; min_price: number; max_price: number }>();
  return c.json({
    category: {
      id: cat.id,
      slug: cat.slug,
      name: { en: cat.name_en, fr: cat.name_fr, ar: cat.name_ar },
      icon: cat.icon,
      imageUrl: cat.image_url,
      sortOrder: cat.sort_order,
      subcategories: subs.map((s) => ({
        id: s.id,
        categoryId: s.category_id,
        slug: s.slug,
        name: { en: s.name_en, fr: s.name_fr, ar: s.name_ar },
        sortOrder: s.sort_order,
      })),
    },
    stats: {
      total: Number(stats?.total ?? 0),
      minPrice: stats?.min_price ?? 0,
      maxPrice: stats?.max_price ?? 0,
    },
  });
});

catalogRoutes.get('/products', async (c) => {
  const { db } = deps(c);
  const url = new URL(c.req.url);
  const { page, limit } = pageParams(url, 24);
  if (page === 1) await expireListings(db);
  const conditions = (url.searchParams.get('condition') ?? url.searchParams.get('conditions') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const num = (key: string) => {
    const raw = url.searchParams.get(key);
    if (raw === null || raw === '') return undefined;
    const n = Number(raw);
    return Number.isFinite(n) ? n : undefined;
  };
  const result = await listProducts(db, {
    q: url.searchParams.get('q')?.trim() || undefined,
    category: url.searchParams.get('category') || undefined,
    subcategory: url.searchParams.get('subcategory') || undefined,
    conditions,
    minPrice: num('minPrice'),
    maxPrice: num('maxPrice'),
    wilaya: url.searchParams.get('wilaya') || undefined,
    city: url.searchParams.get('city') || undefined,
    sellerId: url.searchParams.get('seller') || undefined,
    storeSlug: url.searchParams.get('store') || undefined,
    featured: url.searchParams.get('featured') === '1',
    negotiable: url.searchParams.get('negotiable') === '1',
    sort: url.searchParams.get('sort') ?? 'newest',
    page,
    limit,
  });
  await attachFavoriteState(db, result.items, currentUser(c)?.id ?? null);
  return c.json({ products: result.items, pagination: { page: result.page, limit: result.limit, total: result.total, totalPages: result.totalPages } });
});

catalogRoutes.get('/products/:slug', async (c) => {
  const { db } = deps(c);
  const key = c.req.param('slug');
  const user = currentUser(c);
  const product = await getProductDetail(db, key);
  if (!product) throw notFound('Product');
  const isOwner = user && user.id === product.seller.id;
  const isAdmin = user?.role === 'admin';
  if (product.status !== 'active' && !isOwner && !isAdmin) throw notFound('Product');

  // record a unique-ish view per viewer per day
  const day = new Date().toISOString().slice(0, 10);
  const viewerKey = await sha256Hex(
    `${c.get('ip')}|${c.req.header('user-agent') ?? ''}|${user?.id ?? getCookie(c, 'souq_visitor') ?? 'anon'}|${day}`,
  );
  const seen = await db
    .prepare(`SELECT id FROM product_views WHERE product_id = ? AND viewer_key = ? LIMIT 1`)
    .bind(product.id, viewerKey)
    .first();
  if (!seen && !isOwner) {
    await db
      .prepare(`INSERT INTO product_views (id, product_id, viewer_id, viewer_key, created_at) VALUES (?,?,?,?,?)`)
      .bind(`vw_${crypto.randomUUID().replace(/-/g, '')}`, product.id, user?.id ?? null, viewerKey, nowIso())
      .run();
    await db.prepare(`UPDATE products SET view_count = view_count + 1 WHERE id = ?`).bind(product.id).run();
  }
  const isFavorite = user
    ? Boolean(
        await db.prepare(`SELECT product_id FROM favorites WHERE user_id = ? AND product_id = ?`).bind(user.id, product.id).first(),
      )
    : false;

  const sellerProfile = await db
    .prepare(
      `SELECT p.phone, p.city, p.wilaya, u.created_at AS joined_at,
              (SELECT COUNT(*) FROM products WHERE seller_id = p.user_id AND status = 'active' AND deleted_at IS NULL) AS active_listings
         FROM user_profiles p JOIN users u ON u.id = p.user_id WHERE p.user_id = ?`,
    )
    .bind(product.seller.id)
    .first<{ phone: string | null; city: string | null; wilaya: string | null; joined_at: string; active_listings: number }>();

  const sellerReviews = await db
    .prepare(`SELECT COUNT(*) AS count FROM reviews WHERE seller_id = ? AND status = 'published'`)
    .bind(product.seller.id)
    .first<{ count: number }>();

  return c.json({
    product: {
      ...product,
      isFavorite,
      seller: {
        ...product.seller,
        phone: user && product.contactPreference !== 'chat' ? sellerProfile?.phone ?? null : null,
        joinedAt: sellerProfile?.joined_at ?? null,
        activeListings: sellerProfile?.active_listings ?? 0,
        reviewCount: sellerReviews?.count ?? 0,
      },
      canEdit: Boolean(isOwner || isAdmin),
      categoryId: product.category.id,
      subcategoryId: product.subcategory?.id ?? null,
    },
  });
});

catalogRoutes.get('/products/:slug/similar', async (c) => {
  const { db } = deps(c);
  const key = c.req.param('slug');
  const product = await db
    .prepare(`SELECT id, category_id, seller_id, price_dzd, status FROM products WHERE slug = ? OR id = ?`)
    .bind(key, key)
    .first<{ id: string; category_id: string; seller_id: string; price_dzd: number; status: string }>();
  if (!product) throw notFound('Product');
  const { results } = await db
    .prepare(
      `${PRODUCT_SELECT}
        WHERE p.deleted_at IS NULL AND p.status = 'active' AND p.id != ?
          AND (p.category_id = ? OR ABS(p.price_dzd - ?) <= ?)
        ORDER BY CASE WHEN p.category_id = ? THEN 0 ELSE 1 END,
                 ABS(p.price_dzd - ?) ASC, p.view_count DESC
        LIMIT 8`,
    )
    .bind(product.id, product.category_id, product.price_dzd, Math.max(2000, product.price_dzd * 0.4), product.category_id, product.price_dzd)
    .all<ProductRow>();
  const items = await attachImages(db, results.map((r) => mapProduct(r)));
  await attachFavoriteState(db, items, currentUser(c)?.id ?? null);
  return c.json({ products: items });
});

catalogRoutes.get('/products/:slug/reviews', async (c) => {
  const { db } = deps(c);
  const row = await db
    .prepare(`SELECT id FROM products WHERE slug = ? OR id = ?`)
    .bind(c.req.param('slug'), c.req.param('slug'))
    .first<{ id: string }>();
  if (!row) throw notFound('Product');
  return c.json({ reviews: await reviewsForProduct(db, row.id) });
});

catalogRoutes.get('/suggest', async (c) => {
  const { db } = deps(c);
  const q = (c.req.query('q') ?? '').trim().slice(0, 60);
  if (q.length < 2) return c.json({ suggestions: [] });
  if (!(await checkRateLimit(db, `suggest:${c.get('ip')}`, 120, 60))) {
    return c.json({ suggestions: [] }, 429);
  }
  const like = `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  const { results: products } = await db
    .prepare(
      `SELECT title, slug, price_dzd FROM products
        WHERE status = 'active' AND deleted_at IS NULL AND lower(title) LIKE ? ESCAPE '\\'
        ORDER BY view_count DESC LIMIT 6`,
    )
    .bind(like.toLowerCase())
    .all<{ title: string; slug: string; price_dzd: number }>();
  const { results: cats } = await db
    .prepare(
      `SELECT slug, name_en, name_fr, name_ar FROM categories
        WHERE deleted_at IS NULL AND is_active = 1 AND (lower(name_en) LIKE ? OR lower(name_fr) LIKE ? OR name_ar LIKE ?)
        LIMIT 3`,
    )
    .bind(like.toLowerCase(), like.toLowerCase(), like)
    .all<Record<string, any>>();
  return c.json({
    suggestions: [
      ...cats.map((cat) => ({
        type: 'category' as const,
        label: cat.name_en,
        name: { en: cat.name_en, fr: cat.name_fr, ar: cat.name_ar },
        href: `/category/${cat.slug}`,
      })),
      ...products.map((p) => ({
        type: 'product' as const,
        label: p.title,
        price: p.price_dzd,
        href: `/product/${p.slug}`,
      })),
    ],
  });
});

catalogRoutes.get('/stores', async (c) => {
  const { db } = deps(c);
  const limit = Math.min(24, Number(c.req.query('limit') ?? 8));
  const { results } = await db
    .prepare(
      `SELECT st.*, up.full_name AS owner_name,
              (SELECT COUNT(*) FROM products p WHERE p.store_id = st.id AND p.status = 'active' AND p.deleted_at IS NULL) AS active_listings,
              (SELECT COUNT(*) FROM products p WHERE p.store_id = st.id AND p.status = 'sold' AND p.deleted_at IS NULL) AS sold_count
         FROM seller_stores st
    LEFT JOIN user_profiles up ON up.user_id = st.user_id
        WHERE st.deleted_at IS NULL AND (SELECT COUNT(*) FROM products p WHERE p.store_id = st.id AND p.status = 'active') > 0
        ORDER BY st.is_verified DESC, st.rating_avg DESC, active_listings DESC
        LIMIT ?`,
    )
    .bind(limit)
    .all<Record<string, any>>();
  return c.json({
    stores: results.map((s) => ({
      id: s.id,
      slug: s.slug,
      name: s.name,
      description: s.description,
      city: s.city,
      wilaya: s.wilaya,
      logoUrl: s.logo_url,
      coverUrl: s.cover_url,
      verified: s.is_verified === 1,
      rating: s.rating_avg,
      ratingCount: s.rating_count,
      responseTime: s.response_time,
      activeListings: Number(s.active_listings),
      soldCount: Number(s.sold_count),
      ownerName: s.owner_name,
    })),
  });
});

catalogRoutes.get('/stores/:slug', async (c) => {
  const { db } = deps(c);
  const slug = c.req.param('slug');
  const store = await db
    .prepare(
      `SELECT st.*, up.full_name AS owner_name, up.bio, up.avatar_url, u.created_at AS joined_at, u.id AS user_id
         FROM seller_stores st
         JOIN users u ON u.id = st.user_id
    LEFT JOIN user_profiles up ON up.user_id = st.user_id
        WHERE st.slug = ? AND st.deleted_at IS NULL`,
    )
    .bind(slug)
    .first<Record<string, any>>();
  if (!store) throw notFound('Seller');
  const stats = await db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM products WHERE seller_id = ? AND status = 'active' AND deleted_at IS NULL) AS active,
        (SELECT COUNT(*) FROM products WHERE seller_id = ? AND status = 'sold' AND deleted_at IS NULL) AS sold,
        (SELECT COUNT(*) FROM reviews WHERE seller_id = ? AND status = 'published') AS reviews`,
    )
    .bind(store.user_id, store.user_id, store.user_id)
    .first<{ active: number; sold: number; reviews: number }>();
  const { results: reviews } = await db
    .prepare(
      `SELECT r.id, r.rating, r.comment, r.seller_response, r.created_at, up.full_name AS buyer_name,
              p.title AS product_title, p.slug AS product_slug
         FROM reviews r
    LEFT JOIN user_profiles up ON up.user_id = r.buyer_id
    LEFT JOIN products p ON p.id = r.product_id
        WHERE r.seller_id = ? AND r.status = 'published'
        ORDER BY r.created_at DESC LIMIT 12`,
    )
    .bind(store.user_id)
    .all<Record<string, any>>();
  return c.json({
    store: {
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
      verified: store.is_verified === 1,
      rating: store.rating_avg,
      ratingCount: store.rating_count,
      responseTime: store.response_time,
      ownerName: store.owner_name,
      joinedAt: store.joined_at,
      isOwner: currentUser(c)?.id === store.user_id,
      stats: { active: Number(stats?.active ?? 0), sold: Number(stats?.sold ?? 0), reviews: Number(stats?.reviews ?? 0) },
    },
    reviews: reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      sellerResponse: r.seller_response,
      createdAt: r.created_at,
      buyerName: r.buyer_name,
      product: { title: r.product_title, slug: r.product_slug },
    })),
  });
});

catalogRoutes.get('/marketplace/stats', async (c) => {
  const { db } = deps(c);
  const stats = await db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM products WHERE status = 'active' AND deleted_at IS NULL) AS listings,
        (SELECT COUNT(*) FROM users WHERE status = 'active' AND is_seller = 1 AND deleted_at IS NULL) AS sellers,
        (SELECT COUNT(*) FROM products WHERE status = 'sold' AND deleted_at IS NULL) AS sold,
        (SELECT COUNT(*) FROM categories WHERE is_active = 1 AND deleted_at IS NULL) AS categories,
        (SELECT COUNT(*) FROM reviews WHERE status = 'published') AS reviews`,
    )
    .first<Record<string, number>>();
  return c.json({
    listings: Number(stats?.listings ?? 0),
    sellers: Number(stats?.sellers ?? 0),
    sold: Number(stats?.sold ?? 0),
    categories: Number(stats?.categories ?? 0),
    reviews: Number(stats?.reviews ?? 0),
  });
});

catalogRoutes.get('/settings/public', async (c) => {
  const { db } = deps(c);
  const { results } = await db.prepare(`SELECT key, value FROM site_settings`).all<{ key: string; value: string }>();
  const settings = Object.fromEntries(results.map((r) => [r.key, parseJson(r.value, r.value as unknown)]));
  const allowed = ['site_name', 'support_email', 'support_phone', 'currency', 'listing_days', 'payment_methods', 'announcement'];
  return c.json({ settings: Object.fromEntries(Object.entries(settings).filter(([k]) => allowed.includes(k))) });
});


/* ------------------------------------------------------------------ newsletter & contact */

const newsletterSchema = z.object({ email: z.string().trim().toLowerCase().email().max(190), source: z.string().max(40).optional() });

catalogRoutes.post('/newsletter', async (c) => {
  const { db } = deps(c);
  if (!(await checkRateLimit(db, `newsletter:${c.get('ip')}`, 10, 3600))) {
    return c.json({ error: 'Too many subscriptions. Please try again later.' }, 429);
  }
  const data = newsletterSchema.parse(await c.req.json());
  await db
    .prepare(`INSERT INTO newsletter_subscribers (email, source, created_at) VALUES (?,?,?) ON CONFLICT(email) DO NOTHING`)
    .bind(data.email, data.source ?? 'site', nowIso())
    .run();
  return c.json({ ok: true });
});

const contactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(190),
  subject: z.string().trim().min(3).max(140),
  message: z.string().trim().min(10).max(4000),
});

catalogRoutes.post('/contact', async (c) => {
  const { db } = deps(c);
  if (!(await checkRateLimit(db, `contact:${c.get('ip')}`, 6, 3600))) {
    return c.json({ error: 'Too many messages. Please try again later.' }, 429);
  }
  const data = contactSchema.parse(await c.req.json());
  await db
    .prepare(`INSERT INTO contact_messages (id, name, email, subject, message, created_at) VALUES (?,?,?,?,?,?)`)
    .bind(newId('ctc'), data.name, data.email, data.subject, data.message, nowIso())
    .run();
  return c.json({ ok: true, message: 'Your message has been received.' }, 201);
});

