import { Hono } from 'hono';
import type { HonoEnv } from '../lib/context';
import { deps } from '../lib/context';
import { apiError, notFound } from '../lib/errors';
import { requireUser } from '../lib/guards';
import { nowIso, addDays } from '../lib/core';
import { storeSchema } from '../lib/validation';

export const sellerRoutes = new Hono<HonoEnv>();

async function resolveStore(c: any) {
  const { db } = deps(c);
  const user = requireUser(c);
  const store = await db
    .prepare(`SELECT * FROM seller_stores WHERE user_id = ? AND deleted_at IS NULL`)
    .bind(user.id)
    .first<Record<string, any>>();
  if (!store) {
    if (user.isSeller || user.role === 'admin') throw notFound('Store');
    throw apiError(403, 'Seller account required');
  }
  return { store, user, db };
}

sellerRoutes.get('/overview', async (c) => {
  const { store, db } = await resolveStore(c);
  const sellerId = store.user_id;
  const [listingRows, engagement, orderRows, revenue, recentOrders, topListings, reviewAgg, unread] =
    await Promise.all([
      db
        .prepare(`SELECT status, COUNT(*) AS total FROM products WHERE seller_id = ? AND deleted_at IS NULL GROUP BY status`)
        .bind(sellerId)
        .all<{ status: string; total: number }>(),
      db
        .prepare(`SELECT COALESCE(SUM(view_count),0) AS views, COALESCE(SUM(favorite_count),0) AS favorites FROM products WHERE seller_id = ? AND deleted_at IS NULL`)
        .bind(sellerId)
        .first<{ views: number; favorites: number }>(),
      db
        .prepare(`SELECT status, COUNT(*) AS total FROM orders WHERE seller_id = ? GROUP BY status`)
        .bind(sellerId)
        .all<{ status: string; total: number }>(),
      db
        .prepare(`SELECT COALESCE(SUM(total_dzd),0) AS total FROM orders WHERE seller_id = ? AND status = 'completed'`)
        .bind(sellerId)
        .first<{ total: number }>(),
      db
        .prepare(`SELECT * FROM orders WHERE seller_id = ? ORDER BY created_at DESC LIMIT 5`)
        .bind(sellerId)
        .all<Record<string, any>>(),
      db
        .prepare(
          `SELECT p.id, p.slug, p.title, p.view_count, p.favorite_count, p.price_dzd, p.status,
                  (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order LIMIT 1) AS image
             FROM products p WHERE p.seller_id = ? AND p.deleted_at IS NULL
             ORDER BY p.view_count DESC LIMIT 5`,
        )
        .bind(sellerId)
        .all<Record<string, any>>(),
      db
        .prepare(`SELECT COALESCE(AVG(rating),0) AS avg, COUNT(*) AS count FROM reviews WHERE seller_id = ? AND status = 'published'`)
        .bind(sellerId)
        .first<{ avg: number; count: number }>(),
      db
        .prepare(
          `SELECT COALESCE(SUM(seller_unread),0) AS unread FROM conversations WHERE seller_id = ?`,
        )
        .bind(sellerId)
        .first<{ unread: number }>(),
    ]);

  const listingCounts: Record<string, number> = { active: 0, paused: 0, sold: 0, draft: 0, expired: 0, removed: 0 };
  for (const row of listingRows.results) listingCounts[row.status] = Number(row.total);
  const orderCounts: Record<string, number> = { pending: 0, confirmed: 0, shipped: 0, completed: 0, cancelled: 0, refunded: 0 };
  for (const row of orderRows.results) orderCounts[row.status] = Number(row.total);

  return c.json({
    store: { id: store.id, slug: store.slug, name: store.name, verified: store.is_verified === 1, rating: store.rating_avg, ratingCount: store.rating_count },
    listings: listingCounts,
    orders: orderCounts,
    views: Number(engagement?.views ?? 0),
    favorites: Number(engagement?.favorites ?? 0),
    revenue: Number(revenue?.total ?? 0),
    ratingAverage: Number(Number(reviewAgg?.avg ?? 0).toFixed(1)),
    ratingCount: Number(reviewAgg?.count ?? 0),
    unreadMessages: Number(unread?.unread ?? 0),
    recentOrders: recentOrders.results.map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      status: o.status,
      total: o.total_dzd,
      createdAt: o.created_at,
      buyer: o.delivery_name,
    })),
    topListings: topListings.results.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      views: p.view_count,
      favorites: p.favorite_count,
      price: p.price_dzd,
      status: p.status,
      image: p.image,
    })),
  });
});

sellerRoutes.get('/stats', async (c) => {
  const { store, db } = await resolveStore(c);
  const sellerId = store.user_id;
  const since = addDays(-14);
  const { results: dailyViews } = await db
    .prepare(
      `SELECT substr(pv.created_at, 1, 10) AS day, COUNT(*) AS total
         FROM product_views pv JOIN products p ON p.id = pv.product_id
        WHERE p.seller_id = ? AND pv.created_at >= ?
        GROUP BY day ORDER BY day ASC`,
    )
    .bind(sellerId, since)
    .all<{ day: string; total: number }>();
  const { results: monthlySales } = await db
    .prepare(
      `SELECT substr(created_at, 1, 7) AS month, COUNT(*) AS orders, COALESCE(SUM(total_dzd),0) AS revenue
         FROM orders WHERE seller_id = ? AND status IN ('completed','confirmed','shipped')
         GROUP BY month ORDER BY month DESC LIMIT 6`,
    )
    .bind(sellerId)
    .all<{ month: string; orders: number; revenue: number }>();
  const { results: byCondition } = await db
    .prepare(`SELECT condition, COUNT(*) AS total FROM products WHERE seller_id = ? AND deleted_at IS NULL GROUP BY condition`)
    .bind(sellerId)
    .all<{ condition: string; total: number }>();
  const { results: byCategory } = await db
    .prepare(
      `SELECT c.name_en AS category, COUNT(*) AS total FROM products p JOIN categories c ON c.id = p.category_id
        WHERE p.seller_id = ? AND p.deleted_at IS NULL GROUP BY c.id ORDER BY total DESC LIMIT 6`,
    )
    .bind(sellerId)
    .all<{ category: string; total: number }>();
  const totals = await db
    .prepare(
      `SELECT COUNT(*) AS enquiries FROM conversations WHERE seller_id = ?`,
    )
    .bind(sellerId)
    .first<{ enquiries: number }>();

  const days: { day: string; total: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const day = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
    days.push({ day, total: Number(dailyViews.find((d) => d.day === day)?.total ?? 0) });
  }
  return c.json({
    dailyViews: days,
    monthlySales: monthlySales.map((m) => ({ month: m.month, orders: Number(m.orders), revenue: Number(m.revenue) })).reverse(),
    conditions: byCondition.map((r) => ({ condition: r.condition, total: Number(r.total) })),
    categories: byCategory.map((r) => ({ category: r.category, total: Number(r.total) })),
    enquiries: Number(totals?.enquiries ?? 0),
  });
});

sellerRoutes.get('/reviews', async (c) => {
  const { store, db } = await resolveStore(c);
  const { results } = await db
    .prepare(
      `SELECT r.id, r.rating, r.comment, r.seller_response, r.status, r.created_at,
              up.full_name AS buyer_name, p.title, p.slug
         FROM reviews r
    LEFT JOIN user_profiles up ON up.user_id = r.buyer_id
    LEFT JOIN products p ON p.id = r.product_id
        WHERE r.seller_id = ? ORDER BY r.created_at DESC LIMIT 100`,
    )
    .bind(store.user_id)
    .all<Record<string, any>>();
  return c.json({
    reviews: results.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      sellerResponse: r.seller_response,
      status: r.status,
      createdAt: r.created_at,
      buyerName: r.buyer_name ?? 'Buyer',
      product: { title: r.title, slug: r.slug },
    })),
  });
});

sellerRoutes.get('/store', async (c) => {
  const { store } = await resolveStore(c);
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
      responseTime: store.response_time,
      verified: store.is_verified === 1,
      rating: store.rating_avg,
      ratingCount: store.rating_count,
      createdAt: store.created_at,
    },
  });
});

sellerRoutes.patch('/store', async (c) => {
  const { store, db } = await resolveStore(c);
  const data = storeSchema.parse(await c.req.json());
  const safeAsset = (url?: string) =>
    url === undefined ? undefined : url === '' ? null : /^\/(api\/uploads|media)\/[a-zA-Z0-9/_\-.]+$/.test(url) ? url : undefined;
  await db
    .prepare(
      `UPDATE seller_stores SET name = ?, description = ?, city = ?, wilaya = ?, phone = ?, email = ?,
        response_time = COALESCE(?, response_time), logo_url = COALESCE(?, logo_url), cover_url = COALESCE(?, cover_url),
        updated_at = ? WHERE id = ?`,
    )
    .bind(
      data.name,
      data.description ?? null,
      data.city,
      data.wilaya,
      data.phone ?? null,
      data.email ?? null,
      data.responseTime ?? null,
      safeAsset(data.logoUrl) ?? null,
      safeAsset(data.coverUrl) ?? null,
      nowIso(),
      store.id,
    )
    .run();
  return c.json({ ok: true });
});
