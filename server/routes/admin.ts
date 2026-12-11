import { Hono } from 'hono';
import type { HonoEnv } from '../lib/context';
import { deps } from '../lib/context';
import { apiError, notFound } from '../lib/errors';
import { requireAdmin } from '../lib/guards';
import { newId, nowIso, pageParams, slugify } from '../lib/core';
import {
  adminReportUpdateSchema,
  adminReviewUpdateSchema,
  adminUserUpdateSchema,
  categorySchema,
  settingsSchema,
  subcategorySchema,
} from '../lib/validation';
import { notify, recalcStoreRating } from '../lib/queries';

export const adminRoutes = new Hono<HonoEnv>();

adminRoutes.use('*', async (c, next) => {
  requireAdmin(c);
  await next();
});

async function audit(c: any, action: string, entityType: string, entityId: string | null, meta?: unknown) {
  const { db } = deps(c);
  const admin = requireAdmin(c);
  await db
    .prepare(`INSERT INTO admin_logs (id, admin_id, action, entity_type, entity_id, meta, ip, created_at) VALUES (?,?,?,?,?,?,?,?)`)
    .bind(
      newId('log'),
      admin.id,
      action,
      entityType,
      entityId,
      meta ? JSON.stringify(meta) : null,
      c.get('ip'),
      nowIso(),
    )
    .run();
}

adminRoutes.get('/overview', async (c) => {
  const { db } = deps(c);
  const totals = await db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM users WHERE deleted_at IS NULL) AS users,
        (SELECT COUNT(*) FROM users WHERE is_seller = 1 AND deleted_at IS NULL) AS sellers,
        (SELECT COUNT(*) FROM users WHERE status = 'suspended') AS suspended,
        (SELECT COUNT(*) FROM products WHERE deleted_at IS NULL) AS products,
        (SELECT COUNT(*) FROM products WHERE status = 'active' AND deleted_at IS NULL) AS active_products,
        (SELECT COUNT(*) FROM products WHERE date(created_at) = date('now')) AS products_today,
        (SELECT COUNT(*) FROM orders) AS orders,
        (SELECT COALESCE(SUM(total_dzd),0) FROM orders WHERE status = 'completed') AS gmv,
        (SELECT COUNT(*) FROM orders WHERE status = 'pending') AS pending_orders,
        (SELECT COUNT(*) FROM reports WHERE status IN ('open','reviewing')) AS open_reports,
        (SELECT COUNT(*) FROM reviews WHERE status = 'published') AS reviews,
        (SELECT COUNT(*) FROM messages) AS messages,
        (SELECT COUNT(*) FROM users WHERE date(created_at) = date('now')) AS users_today`,
    )
    .first<Record<string, number>>();
  const { results: latestUsers } = await db
    .prepare(
      `SELECT u.id, u.email, u.role, u.status, u.is_seller, u.created_at, up.full_name
         FROM users u LEFT JOIN user_profiles up ON up.user_id = u.id
        WHERE u.deleted_at IS NULL ORDER BY u.created_at DESC LIMIT 6`,
    )
    .all<Record<string, any>>();
  const { results: latestOrders } = await db
    .prepare(
      `SELECT o.id, o.order_number, o.status, o.total_dzd, o.created_at,
              (SELECT title_snapshot FROM order_items WHERE order_id = o.id LIMIT 1) AS title
         FROM orders o ORDER BY o.created_at DESC LIMIT 6`,
    )
    .all<Record<string, any>>();
  const { results: openReports } = await db
    .prepare(
      `SELECT r.id, r.reason, r.status, r.created_at, p.title, p.slug
         FROM reports r LEFT JOIN products p ON p.id = r.product_id
        WHERE r.status IN ('open','reviewing') ORDER BY r.created_at ASC LIMIT 5`,
    )
    .all<Record<string, any>>();
  return c.json({
    totals: {
      users: Number(totals?.users ?? 0),
      sellers: Number(totals?.sellers ?? 0),
      suspended: Number(totals?.suspended ?? 0),
      products: Number(totals?.products ?? 0),
      activeProducts: Number(totals?.active_products ?? 0),
      productsToday: Number(totals?.products_today ?? 0),
      orders: Number(totals?.orders ?? 0),
      gmv: Number(totals?.gmv ?? 0),
      pendingOrders: Number(totals?.pending_orders ?? 0),
      openReports: Number(totals?.open_reports ?? 0),
      reviews: Number(totals?.reviews ?? 0),
      messages: Number(totals?.messages ?? 0),
      usersToday: Number(totals?.users_today ?? 0),
    },
    latestUsers: latestUsers.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.full_name,
      role: u.role,
      status: u.status,
      isSeller: u.is_seller === 1,
      createdAt: u.created_at,
    })),
    latestOrders: latestOrders.map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      status: o.status,
      total: o.total_dzd,
      title: o.title,
      createdAt: o.created_at,
    })),
    openReports: openReports.map((r) => ({
      id: r.id,
      reason: r.reason,
      status: r.status,
      title: r.title,
      slug: r.slug,
      createdAt: r.created_at,
    })),
  });
});

adminRoutes.get('/users', async (c) => {
  const { db } = deps(c);
  const url = new URL(c.req.url);
  const { page, limit } = pageParams(url, 20);
  const where = ['u.deleted_at IS NULL'];
  const binds: unknown[] = [];
  const q = url.searchParams.get('q')?.trim();
  if (q) {
    where.push('(lower(u.email) LIKE ? OR lower(COALESCE(up.full_name,"")) LIKE ?)');
    binds.push(`%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`);
  }
  const role = url.searchParams.get('role');
  if (role) {
    where.push('u.role = ?');
    binds.push(role);
  }
  const status = url.searchParams.get('status');
  if (status) {
    where.push('u.status = ?');
    binds.push(status);
  }
  const whereSql = where.join(' AND ');
  const total = await db
    .prepare(`SELECT COUNT(*) AS total FROM users u LEFT JOIN user_profiles up ON up.user_id = u.id WHERE ${whereSql}`)
    .bind(...binds)
    .first<{ total: number }>();
  const { results } = await db
    .prepare(
      `SELECT u.id, u.email, u.role, u.status, u.is_seller, u.created_at, u.last_login_at,
              up.full_name, up.phone, up.city, up.wilaya,
              (SELECT COUNT(*) FROM products p WHERE p.seller_id = u.id AND p.deleted_at IS NULL) AS listings,
              (SELECT COUNT(*) FROM orders o WHERE o.buyer_id = u.id) AS purchases
         FROM users u LEFT JOIN user_profiles up ON up.user_id = u.id
        WHERE ${whereSql} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`,
    )
    .bind(...binds, limit, (page - 1) * limit)
    .all<Record<string, any>>();
  return c.json({
    users: results.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.full_name ?? u.email,
      role: u.role,
      status: u.status,
      isSeller: u.is_seller === 1,
      phone: u.phone,
      city: u.city,
      wilaya: u.wilaya,
      listings: Number(u.listings),
      purchases: Number(u.purchases),
      createdAt: u.created_at,
      lastLoginAt: u.last_login_at,
    })),
    pagination: { page, limit, total: Number(total?.total ?? 0), totalPages: Math.max(1, Math.ceil(Number(total?.total ?? 0) / limit)) },
  });
});

adminRoutes.patch('/users/:id', async (c) => {
  const { db } = deps(c);
  const admin = requireAdmin(c);
  const targetId = c.req.param('id');
  const data = adminUserUpdateSchema.parse(await c.req.json());
  const target = await db.prepare(`SELECT id, role, status FROM users WHERE id = ? AND deleted_at IS NULL`).bind(targetId).first<Record<string, any>>();
  if (!target) throw notFound('User');
  if (target.id === admin.id && (data.status === 'suspended' || data.role === 'user')) {
    throw apiError(400, 'You cannot downgrade or suspend your own account');
  }
  if (target.role === 'admin' && data.role === 'user') {
    const admins = await db.prepare(`SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND status = 'active'`).first<{ total: number }>();
    if ((admins?.total ?? 0) <= 1) throw apiError(400, 'At least one administrator must remain');
  }
  const fields: string[] = [];
  const values: unknown[] = [];
  if (data.role) {
    fields.push('role = ?');
    values.push(data.role);
  }
  if (data.status) {
    fields.push('status = ?');
    values.push(data.status);
    if (data.status === 'suspended') {
      await db.prepare(`UPDATE sessions SET revoked_at = ? WHERE user_id = ?`).bind(nowIso(), targetId).run();
    }
  }
  if (data.isSeller !== undefined) {
    fields.push('is_seller = ?');
    values.push(data.isSeller ? 1 : 0);
  }
  if (fields.length) {
    fields.push('updated_at = ?');
    values.push(nowIso(), targetId);
    await db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).bind(...values).run();
  }
  await audit(c, 'user.update', 'user', targetId, data);
  return c.json({ ok: true });
});

adminRoutes.get('/products', async (c) => {
  const { db } = deps(c);
  const url = new URL(c.req.url);
  const { page, limit } = pageParams(url, 20);
  const where = ['p.deleted_at IS NULL'];
  const binds: unknown[] = [];
  const q = url.searchParams.get('q')?.trim();
  if (q) {
    where.push('(lower(p.title) LIKE ? OR lower(u.email) LIKE ?)');
    binds.push(`%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`);
  }
  const status = url.searchParams.get('status');
  if (status) {
    where.push('p.status = ?');
    binds.push(status);
  }
  const category = url.searchParams.get('category');
  if (category) {
    where.push('p.category_id = ?');
    binds.push(category);
  }
  const whereSql = where.join(' AND ');
  const total = await db
    .prepare(`SELECT COUNT(*) AS total FROM products p JOIN users u ON u.id = p.seller_id WHERE ${whereSql}`)
    .bind(...binds)
    .first<{ total: number }>();
  const { results } = await db
    .prepare(
      `SELECT p.id, p.slug, p.title, p.price_dzd, p.status, p.is_featured, p.is_demo, p.view_count, p.created_at,
              u.email AS seller_email, up.full_name AS seller_name, c.name_en AS category,
              (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order LIMIT 1) AS image
         FROM products p JOIN users u ON u.id = p.seller_id
    LEFT JOIN user_profiles up ON up.user_id = p.seller_id
    LEFT JOIN categories c ON c.id = p.category_id
        WHERE ${whereSql} ORDER BY p.created_at DESC LIMIT ? OFFSET ?`,
    )
    .bind(...binds, limit, (page - 1) * limit)
    .all<Record<string, any>>();
  return c.json({
    products: results.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      price: p.price_dzd,
      status: p.status,
      isFeatured: p.is_featured === 1,
      isDemo: p.is_demo === 1,
      views: p.view_count,
      createdAt: p.created_at,
      seller: { email: p.seller_email, name: p.seller_name },
      category: p.category,
      image: p.image,
    })),
    pagination: { page, limit, total: Number(total?.total ?? 0), totalPages: Math.max(1, Math.ceil(Number(total?.total ?? 0) / limit)) },
  });
});

adminRoutes.patch('/products/:id', async (c) => {
  const { db } = deps(c);
  const body = await c.req.json().catch(() => ({}));
  const id = c.req.param('id');
  const product = await db.prepare(`SELECT id, seller_id, title, status FROM products WHERE id = ? AND deleted_at IS NULL`).bind(id).first<Record<string, any>>();
  if (!product) throw notFound('Product');
  const fields: string[] = [];
  const values: unknown[] = [];
  if (body.status) {
    if (!['active', 'paused', 'sold', 'expired', 'removed'].includes(body.status)) throw apiError(422, 'Invalid status');
    fields.push('status = ?');
    values.push(body.status);
  }
  if (body.isFeatured !== undefined) {
    fields.push('is_featured = ?');
    values.push(body.isFeatured ? 1 : 0);
  }
  if (fields.length) {
    fields.push('updated_at = ?');
    values.push(nowIso(), id);
    await db.prepare(`UPDATE products SET ${fields.join(', ')} WHERE id = ?`).bind(...values).run();
  }
  if (body.status === 'removed') {
    await notify(
      db,
      product.seller_id,
      'moderation',
      'Your listing was removed',
      `"${product.title}" was removed after a moderation review. Contact support if you believe this is an error.`,
      '/seller/listings',
    );
  }
  await audit(c, 'product.update', 'product', id, body);
  return c.json({ ok: true });
});

adminRoutes.delete('/products/:id', async (c) => {
  const { db } = deps(c);
  const id = c.req.param('id');
  await db.prepare(`UPDATE products SET deleted_at = ?, status = 'removed', updated_at = ? WHERE id = ?`).bind(nowIso(), nowIso(), id).run();
  await audit(c, 'product.delete', 'product', id);
  return c.json({ ok: true });
});

/* ------------------------------------------------------------------ categories */

adminRoutes.get('/categories', async (c) => {
  const { db } = deps(c);
  const { results: cats } = await db
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.deleted_at IS NULL) AS product_count
         FROM categories c WHERE c.deleted_at IS NULL ORDER BY c.sort_order ASC, c.name_en ASC`,
    )
    .all<Record<string, any>>();
  const { results: subs } = await db
    .prepare(
      `SELECT sc.*, (SELECT COUNT(*) FROM products p WHERE p.subcategory_id = sc.id AND p.deleted_at IS NULL) AS product_count
         FROM subcategories sc ORDER BY sc.sort_order ASC, sc.name_en ASC`,
    )
    .all<Record<string, any>>();
  return c.json({
    categories: cats.map((cat) => ({
      id: cat.id,
      slug: cat.slug,
      name: { en: cat.name_en, fr: cat.name_fr, ar: cat.name_ar },
      icon: cat.icon,
      imageUrl: cat.image_url,
      sortOrder: cat.sort_order,
      isActive: cat.is_active === 1,
      productCount: Number(cat.product_count),
      subcategories: subs
        .filter((s) => s.category_id === cat.id)
        .map((s) => ({
          id: s.id,
          categoryId: s.category_id,
          slug: s.slug,
          name: { en: s.name_en, fr: s.name_fr, ar: s.name_ar },
          sortOrder: s.sort_order,
          isActive: s.is_active === 1,
          productCount: Number(s.product_count),
        })),
    })),
  });
});

adminRoutes.post('/categories', async (c) => {
  const { db } = deps(c);
  const data = categorySchema.parse(await c.req.json());
  const slug = data.slug || slugify(data.nameEn);
  const clash = await db.prepare(`SELECT id FROM categories WHERE slug = ?`).bind(slug).first();
  if (clash) throw apiError(409, 'A category with this slug already exists');
  const id = newId('cat');
  const now = nowIso();
  await db
    .prepare(
      `INSERT INTO categories (id, slug, name_en, name_fr, name_ar, icon, sort_order, is_active, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
    )
    .bind(id, slug, data.nameEn, data.nameFr, data.nameAr, data.icon ?? null, data.sortOrder, data.isActive ? 1 : 0, now, now)
    .run();
  await audit(c, 'category.create', 'category', id, data);
  return c.json({ id, slug }, 201);
});

adminRoutes.patch('/categories/:id', async (c) => {
  const { db } = deps(c);
  const data = categorySchema.partial().parse(await c.req.json());
  const id = c.req.param('id');
  const existing = await db.prepare(`SELECT id FROM categories WHERE id = ? AND deleted_at IS NULL`).bind(id).first();
  if (!existing) throw notFound('Category');
  const fields: string[] = [];
  const values: unknown[] = [];
  const map: Record<string, string> = {
    nameEn: 'name_en',
    nameFr: 'name_fr',
    nameAr: 'name_ar',
    icon: 'icon',
    sortOrder: 'sort_order',
  };
  for (const [key, column] of Object.entries(map)) {
    const value = (data as any)[key];
    if (value !== undefined) {
      fields.push(`${column} = ?`);
      values.push(value ?? null);
    }
  }
  if (data.isActive !== undefined) {
    fields.push('is_active = ?');
    values.push(data.isActive ? 1 : 0);
  }
  if (fields.length) {
    fields.push('updated_at = ?');
    values.push(nowIso(), id);
    await db.prepare(`UPDATE categories SET ${fields.join(', ')} WHERE id = ?`).bind(...values).run();
  }
  await audit(c, 'category.update', 'category', id, data);
  return c.json({ ok: true });
});

adminRoutes.delete('/categories/:id', async (c) => {
  const { db } = deps(c);
  const id = c.req.param('id');
  const count = await db.prepare(`SELECT COUNT(*) AS total FROM products WHERE category_id = ? AND deleted_at IS NULL`).bind(id).first<{ total: number }>();
  if ((count?.total ?? 0) > 0) {
    throw apiError(409, 'Move or remove the listings in this category first, or deactivate it instead.');
  }
  await db.prepare(`UPDATE categories SET deleted_at = ?, is_active = 0, updated_at = ? WHERE id = ?`).bind(nowIso(), nowIso(), id).run();
  await audit(c, 'category.delete', 'category', id);
  return c.json({ ok: true });
});

adminRoutes.post('/subcategories', async (c) => {
  const { db } = deps(c);
  const data = subcategorySchema.parse(await c.req.json());
  const cat = await db.prepare(`SELECT id FROM categories WHERE id = ? AND deleted_at IS NULL`).bind(data.categoryId).first();
  if (!cat) throw apiError(422, 'Unknown category');
  const slug = data.slug || slugify(data.nameEn);
  const id = newId('sub');
  const now = nowIso();
  await db
    .prepare(
      `INSERT INTO subcategories (id, category_id, slug, name_en, name_fr, name_ar, sort_order, is_active, created_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
    )
    .bind(id, data.categoryId, slug, data.nameEn, data.nameFr, data.nameAr, data.sortOrder, data.isActive ? 1 : 0, now)
    .run();
  await audit(c, 'subcategory.create', 'subcategory', id, data);
  return c.json({ id, slug }, 201);
});

adminRoutes.patch('/subcategories/:id', async (c) => {
  const { db } = deps(c);
  const data = subcategorySchema.partial().parse(await c.req.json());
  const id = c.req.param('id');
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [key, column] of Object.entries({ nameEn: 'name_en', nameFr: 'name_fr', nameAr: 'name_ar', sortOrder: 'sort_order' })) {
    const value = (data as any)[key];
    if (value !== undefined) {
      fields.push(`${column} = ?`);
      values.push(value ?? null);
    }
  }
  if (data.isActive !== undefined) {
    fields.push('is_active = ?');
    values.push(data.isActive ? 1 : 0);
  }
  if (fields.length) {
    values.push(id);
    await db.prepare(`UPDATE subcategories SET ${fields.join(', ')} WHERE id = ?`).bind(...values).run();
  }
  await audit(c, 'subcategory.update', 'subcategory', id, data);
  return c.json({ ok: true });
});

adminRoutes.delete('/subcategories/:id', async (c) => {
  const { db } = deps(c);
  const id = c.req.param('id');
  const count = await db.prepare(`SELECT COUNT(*) AS total FROM products WHERE subcategory_id = ? AND deleted_at IS NULL`).bind(id).first<{ total: number }>();
  if ((count?.total ?? 0) > 0) throw apiError(409, 'This subcategory still has listings.');
  await db.prepare(`DELETE FROM subcategories WHERE id = ?`).bind(id).run();
  await audit(c, 'subcategory.delete', 'subcategory', id);
  return c.json({ ok: true });
});

/* ------------------------------------------------------------------ moderation */

adminRoutes.get('/reports', async (c) => {
  const { db } = deps(c);
  const url = new URL(c.req.url);
  const { page, limit } = pageParams(url, 20);
  const status = url.searchParams.get('status');
  const where = status ? 'r.status = ?' : '1=1';
  const binds = status ? [status] : [];
  const total = await db.prepare(`SELECT COUNT(*) AS total FROM reports r WHERE ${where}`).bind(...binds).first<{ total: number }>();
  const { results } = await db
    .prepare(
      `SELECT r.*, p.title, p.slug, p.status AS product_status, up.full_name AS reporter_name
         FROM reports r LEFT JOIN products p ON p.id = r.product_id
    LEFT JOIN user_profiles up ON up.user_id = r.reporter_id
        WHERE ${where} ORDER BY r.created_at DESC LIMIT ? OFFSET ?`,
    )
    .bind(...binds, limit, (page - 1) * limit)
    .all<Record<string, any>>();
  return c.json({
    reports: results.map((r) => ({
      id: r.id,
      reason: r.reason,
      details: r.details,
      status: r.status,
      resolutionNote: r.resolution_note,
      createdAt: r.created_at,
      product: { id: r.product_id, title: r.title, slug: r.slug, status: r.product_status },
      reporter: r.reporter_name,
    })),
    pagination: { page, limit, total: Number(total?.total ?? 0), totalPages: Math.max(1, Math.ceil(Number(total?.total ?? 0) / limit)) },
  });
});

adminRoutes.patch('/reports/:id', async (c) => {
  const { db } = deps(c);
  const admin = requireAdmin(c);
  const data = adminReportUpdateSchema.parse(await c.req.json());
  const report = await db.prepare(`SELECT * FROM reports WHERE id = ?`).bind(c.req.param('id')).first<Record<string, any>>();
  if (!report) throw notFound('Report');
  await db
    .prepare(`UPDATE reports SET status = ?, resolution_note = ?, resolved_by = ?, updated_at = ? WHERE id = ?`)
    .bind(data.status, data.resolutionNote ?? null, admin.id, nowIso(), report.id)
    .run();
  if (report.reporter_id) {
    await notify(
      db,
      report.reporter_id,
      'report',
      `Your report was ${data.status}`,
      data.resolutionNote ?? 'Thank you for helping keep SOUQ safe.',
      null,
    );
  }
  await audit(c, 'report.update', 'report', report.id, data);
  return c.json({ ok: true });
});

adminRoutes.get('/reviews', async (c) => {
  const { db } = deps(c);
  const url = new URL(c.req.url);
  const { page, limit } = pageParams(url, 20);
  const status = url.searchParams.get('status');
  const where = status ? 'r.status = ?' : '1=1';
  const binds = status ? [status] : [];
  const total = await db.prepare(`SELECT COUNT(*) AS total FROM reviews r WHERE ${where}`).bind(...binds).first<{ total: number }>();
  const { results } = await db
    .prepare(
      `SELECT r.*, p.title, p.slug, bu.full_name AS buyer_name, su.full_name AS seller_name
         FROM reviews r LEFT JOIN products p ON p.id = r.product_id
    LEFT JOIN user_profiles bu ON bu.user_id = r.buyer_id
    LEFT JOIN user_profiles su ON su.user_id = r.seller_id
        WHERE ${where} ORDER BY r.created_at DESC LIMIT ? OFFSET ?`,
    )
    .bind(...binds, limit, (page - 1) * limit)
    .all<Record<string, any>>();
  return c.json({
    reviews: results.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      sellerResponse: r.seller_response,
      status: r.status,
      createdAt: r.created_at,
      product: { title: r.title, slug: r.slug },
      buyer: r.buyer_name,
      seller: r.seller_name,
    })),
    pagination: { page, limit, total: Number(total?.total ?? 0), totalPages: Math.max(1, Math.ceil(Number(total?.total ?? 0) / limit)) },
  });
});

adminRoutes.patch('/reviews/:id', async (c) => {
  const { db } = deps(c);
  const data = adminReviewUpdateSchema.parse(await c.req.json());
  const review = await db.prepare(`SELECT * FROM reviews WHERE id = ?`).bind(c.req.param('id')).first<Record<string, any>>();
  if (!review) throw notFound('Review');
  await db.prepare(`UPDATE reviews SET status = ?, updated_at = ? WHERE id = ?`).bind(data.status, nowIso(), review.id).run();
  await recalcStoreRating(db, review.seller_id);
  await audit(c, 'review.update', 'review', review.id, data);
  return c.json({ ok: true });
});

adminRoutes.get('/orders', async (c) => {
  const { db } = deps(c);
  const url = new URL(c.req.url);
  const { page, limit } = pageParams(url, 20);
  const where: string[] = ['1=1'];
  const binds: unknown[] = [];
  const status = url.searchParams.get('status');
  if (status) {
    where.push('o.status = ?');
    binds.push(status);
  }
  const q = url.searchParams.get('q')?.trim();
  if (q) {
    where.push('(lower(o.order_number) LIKE ? OR lower(o.delivery_name) LIKE ?)');
    binds.push(`%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`);
  }
  const whereSql = where.join(' AND ');
  const total = await db.prepare(`SELECT COUNT(*) AS total FROM orders o WHERE ${whereSql}`).bind(...binds).first<{ total: number }>();
  const { results } = await db
    .prepare(
      `SELECT o.*, (SELECT title_snapshot FROM order_items oi WHERE oi.order_id = o.id LIMIT 1) AS item_title,
              bu.email AS buyer_email, se.email AS seller_email
         FROM orders o
    LEFT JOIN users bu ON bu.id = o.buyer_id
    LEFT JOIN users se ON se.id = o.seller_id
        WHERE ${whereSql} ORDER BY o.created_at DESC LIMIT ? OFFSET ?`,
    )
    .bind(...binds, limit, (page - 1) * limit)
    .all<Record<string, any>>();
  return c.json({
    orders: results.map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      status: o.status,
      paymentMethod: o.payment_method,
      paymentStatus: o.payment_status,
      total: o.total_dzd,
      createdAt: o.created_at,
      itemTitle: o.item_title,
      buyerEmail: o.buyer_email,
      sellerEmail: o.seller_email,
      deliveryCity: o.delivery_city,
    })),
    pagination: { page, limit, total: Number(total?.total ?? 0), totalPages: Math.max(1, Math.ceil(Number(total?.total ?? 0) / limit)) },
  });
});

/* ------------------------------------------------------------------ settings */

adminRoutes.get('/settings', async (c) => {
  const { db } = deps(c);
  const { results } = await db.prepare(`SELECT key, value, updated_at FROM site_settings ORDER BY key`).all<Record<string, any>>();
  const settings: Record<string, unknown> = {};
  for (const row of results) {
    try {
      settings[row.key] = JSON.parse(row.value);
    } catch {
      settings[row.key] = row.value;
    }
  }
  return c.json({ settings });
});

adminRoutes.put('/settings', async (c) => {
  const { db } = deps(c);
  const data = settingsSchema.parse(await c.req.json());
  const now = nowIso();
  for (const [key, value] of Object.entries(data)) {
    if (!/^[a-z0-9_]{2,60}$/.test(key)) throw apiError(422, `Invalid setting key: ${key}`);
    await db
      .prepare(
        `INSERT INTO site_settings (key, value, updated_at) VALUES (?,?,?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      )
      .bind(key, JSON.stringify(value), now)
      .run();
  }
  await audit(c, 'settings.update', 'settings', null, data);
  return c.json({ ok: true });
});

adminRoutes.get('/contact-messages', async (c) => {
  const { db } = deps(c);
  const { results } = await db
    .prepare(`SELECT id, name, email, subject, message, status, created_at FROM contact_messages ORDER BY created_at DESC LIMIT 100`)
    .all<Record<string, any>>();
  return c.json({
    messages: results.map((m) => ({
      id: m.id,
      name: m.name,
      email: m.email,
      subject: m.subject,
      message: m.message,
      status: m.status,
      createdAt: m.created_at,
    })),
  });
});

adminRoutes.patch('/contact-messages/:id', async (c) => {
  const { db } = deps(c);
  const body = await c.req.json().catch(() => ({}));
  const status = body?.status === 'archived' ? 'archived' : body?.status === 'read' ? 'read' : 'new';
  await db.prepare(`UPDATE contact_messages SET status = ? WHERE id = ?`).bind(status, c.req.param('id')).run();
  return c.json({ ok: true });
});

adminRoutes.get('/logs', async (c) => {
  const { db } = deps(c);
  const url = new URL(c.req.url);
  const { page, limit } = pageParams(url, 30);
  const total = await db.prepare(`SELECT COUNT(*) AS total FROM admin_logs`).first<{ total: number }>();
  const { results } = await db
    .prepare(
      `SELECT l.*, u.email AS admin_email FROM admin_logs l LEFT JOIN users u ON u.id = l.admin_id
        ORDER BY l.created_at DESC LIMIT ? OFFSET ?`,
    )
    .bind(limit, (page - 1) * limit)
    .all<Record<string, any>>();
  return c.json({
    logs: results.map((l) => ({
      id: l.id,
      action: l.action,
      entityType: l.entity_type,
      entityId: l.entity_id,
      meta: l.meta,
      ip: l.ip,
      admin: l.admin_email,
      createdAt: l.created_at,
    })),
    pagination: { page, limit, total: Number(total?.total ?? 0), totalPages: Math.max(1, Math.ceil(Number(total?.total ?? 0) / limit)) },
  });
});
