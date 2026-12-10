import { Hono } from 'hono';
import type { HonoEnv } from '../lib/context';
import { currentUser, deps } from '../lib/context';
import { apiError, forbidden, notFound } from '../lib/errors';
import { requireUser } from '../lib/guards';
import { newId, nowIso, slugify, addDays, pageParams } from '../lib/core';
import { productSchema, productUpdateSchema } from '../lib/validation';
import { mapProduct, PRODUCT_SELECT, attachImages, type ProductRow } from '../lib/queries';
import { LISTING_DAYS } from '../../shared/constants';
import { checkRateLimit } from '../lib/rate-limit';

export const productRoutes = new Hono<HonoEnv>();

const IMAGE_URL_RE = /^\/(api\/uploads|media)\/[a-zA-Z0-9/_\-.]+$/;

function validateImageUrls(images: { url: string; alt?: string }[]) {
  for (const img of images) {
    if (!IMAGE_URL_RE.test(img.url)) {
      throw apiError(422, 'Images must be uploaded through SOUQ upload or a bundled media asset');
    }
  }
}

async function uniqueSlug(db: HonoEnv['Variables']['deps']['db'], title: string) {
  const base = slugify(title) || 'annonce';
  let candidate = base;
  for (let i = 2; i < 60; i++) {
    const exists = await db.prepare(`SELECT id FROM products WHERE slug = ?`).bind(candidate).first();
    if (!exists) return candidate;
    candidate = `${base}-${i}`;
  }
  return `${base}-${Date.now()}`;
}

async function ensureSeller(db: HonoEnv['Variables']['deps']['db'], user: { id: string; fullName: string; isSeller: boolean }) {
  const existing = await db
    .prepare(`SELECT id, slug FROM seller_stores WHERE user_id = ? AND deleted_at IS NULL`)
    .bind(user.id)
    .first<{ id: string; slug: string }>();
  if (existing) return existing;
  let slug = slugify(user.fullName) || `boutique-${user.id.slice(-4)}`;
  const clash = await db.prepare(`SELECT id FROM seller_stores WHERE slug = ?`).bind(slug).first();
  if (clash) slug = `${slug}-${user.id.slice(-4)}`;
  const id = newId('str');
  const now = nowIso();
  await db
    .prepare(
      `INSERT INTO seller_stores (id, user_id, slug, name, city, wilaya, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?)`,
    )
    .bind(id, user.id, slug, `${user.fullName}'s shop`, null, null, now, now)
    .run();
  await db.prepare(`UPDATE users SET is_seller = 1, updated_at = ? WHERE id = ?`).bind(now, user.id).run();
  return { id, slug };
}

async function loadOwnedProduct(c: any, id: string) {
  const { db } = deps(c);
  const user = requireUser(c);
  const row = await db
    .prepare(`SELECT * FROM products WHERE id = ? AND deleted_at IS NULL`)
    .bind(id)
    .first<Record<string, any>>();
  if (!row) throw notFound('Product');
  if (row.seller_id !== user.id && user.role !== 'admin') throw forbidden('This listing belongs to another seller');
  return { row, user, db };
}

productRoutes.post('/products', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  if (!(await checkRateLimit(db, `product-create:${user.id}`, 20, 3600))) {
    throw apiError(429, 'Listing limit reached. Please try again later.');
  }
  const data = productSchema.parse(await c.req.json());
  validateImageUrls(data.images);

  const category = await db
    .prepare(`SELECT id FROM categories WHERE id = ? AND deleted_at IS NULL`)
    .bind(data.categoryId)
    .first();
  if (!category) throw apiError(422, 'Unknown category');
  if (data.subcategoryId) {
    const sub = await db
      .prepare(`SELECT id FROM subcategories WHERE id = ? AND category_id = ?`)
      .bind(data.subcategoryId, data.categoryId)
      .first();
    if (!sub) throw apiError(422, 'Subcategory does not belong to the selected category');
  }

  const activeCount = await db
    .prepare(`SELECT COUNT(*) AS total FROM products WHERE seller_id = ? AND status = 'active' AND deleted_at IS NULL`)
    .bind(user.id)
    .first<{ total: number }>();
  if ((activeCount?.total ?? 0) >= 200) throw apiError(429, 'Active listing limit reached (200)');

  const store = await ensureSeller(db, user);
  const id = newId('prd');
  const slug = await uniqueSlug(db, data.title);
  const now = nowIso();
  const publishedAt = data.status === 'draft' ? null : now;
  await db
    .prepare(
      `INSERT INTO products (id, slug, seller_id, store_id, category_id, subcategory_id, title, description,
        price_dzd, is_negotiable, condition, brand, city, wilaya, contact_preference, status,
        published_at, expires_at, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .bind(
      id,
      slug,
      user.id,
      store.id,
      data.categoryId,
      data.subcategoryId ?? null,
      data.title,
      data.description,
      data.price,
      data.isNegotiable ? 1 : 0,
      data.condition,
      data.brand ?? null,
      data.city,
      data.wilaya,
      data.contactPreference,
      data.status,
      publishedAt,
      addDays(LISTING_DAYS),
      now,
      now,
    )
    .run();

  for (let i = 0; i < data.images.length; i++) {
    await db
      .prepare(`INSERT INTO product_images (id, product_id, url, alt, sort_order, created_at) VALUES (?,?,?,?,?,?)`)
      .bind(newId('img'), id, data.images[i].url, data.images[i].alt ?? data.title, i, now)
      .run();
  }

  const created = await db.prepare(`${PRODUCT_SELECT} WHERE p.id = ?`).bind(id).first<ProductRow>();
  const product = mapProduct(created!);
  await attachImages(db, [product]);
  return c.json({ product }, 201);
});

productRoutes.patch('/products/:id', async (c) => {
  const { row, db } = await loadOwnedProduct(c, c.req.param('id'));
  const data = productUpdateSchema.parse(await c.req.json());
  if (data.images) validateImageUrls(data.images);
  if (data.categoryId) {
    const cat = await db
      .prepare(`SELECT id FROM categories WHERE id = ? AND deleted_at IS NULL`)
      .bind(data.categoryId)
      .first();
    if (!cat) throw apiError(422, 'Unknown category');
  }
  if (data.categoryId && data.subcategoryId) {
    const sub = await db
      .prepare(`SELECT id FROM subcategories WHERE id = ? AND category_id = ?`)
      .bind(data.subcategoryId, data.categoryId)
      .first();
    if (!sub) throw apiError(422, 'Subcategory does not belong to the selected category');
  }

  const fields: string[] = [];
  const values: unknown[] = [];
  const set = (column: string, value: unknown) => {
    fields.push(`${column} = ?`);
    values.push(value);
  };
  if (data.title !== undefined) set('title', data.title);
  if (data.description !== undefined) set('description', data.description);
  if (data.categoryId !== undefined) set('category_id', data.categoryId);
  if (data.subcategoryId !== undefined) set('subcategory_id', data.subcategoryId ?? null);
  if (data.price !== undefined) set('price_dzd', data.price);
  if (data.isNegotiable !== undefined) set('is_negotiable', data.isNegotiable ? 1 : 0);
  if (data.condition !== undefined) set('condition', data.condition);
  if (data.brand !== undefined) set('brand', data.brand ?? null);
  if (data.city !== undefined) set('city', data.city);
  if (data.wilaya !== undefined) set('wilaya', data.wilaya);
  if (data.contactPreference !== undefined) set('contact_preference', data.contactPreference);
  if (data.status !== undefined) {
    set('status', data.status);
    if (data.status === 'active' && !row.published_at) set('published_at', nowIso());
  }
  if (fields.length) {
    set('updated_at', nowIso());
    values.push(row.id);
    await db.prepare(`UPDATE products SET ${fields.join(', ')} WHERE id = ?`).bind(...values).run();
  }

  if (data.images) {
    await db.prepare(`DELETE FROM product_images WHERE product_id = ?`).bind(row.id).run();
    const now = nowIso();
    for (let i = 0; i < data.images.length; i++) {
      await db
        .prepare(`INSERT INTO product_images (id, product_id, url, alt, sort_order, created_at) VALUES (?,?,?,?,?,?)`)
        .bind(newId('img'), row.id, data.images[i].url, data.images[i].alt ?? data.title ?? row.title, i, now)
        .run();
    }
  }

  const updated = await db.prepare(`${PRODUCT_SELECT} WHERE p.id = ?`).bind(row.id).first<ProductRow>();
  const product = mapProduct(updated!);
  await attachImages(db, [product]);
  return c.json({ product });
});

productRoutes.delete('/products/:id', async (c) => {
  const { row, db } = await loadOwnedProduct(c, c.req.param('id'));
  await db
    .prepare(`UPDATE products SET deleted_at = ?, status = 'removed', updated_at = ? WHERE id = ?`)
    .bind(nowIso(), nowIso(), row.id)
    .run();
  return c.json({ ok: true });
});

productRoutes.post('/products/:id/status', async (c) => {
  const { row, db } = await loadOwnedProduct(c, c.req.param('id'));
  const body = await c.req.json().catch(() => ({}));
  const status = String(body?.status ?? '');
  const allowed = ['active', 'paused', 'sold', 'draft'];
  if (!allowed.includes(status)) throw apiError(422, 'Unsupported status');
  const now = nowIso();
  let expiresAt = row.expires_at as string | null;
  if (status === 'active') expiresAt = addDays(LISTING_DAYS);
  await db
    .prepare(`UPDATE products SET status = ?, expires_at = ?, published_at = COALESCE(published_at, ?), updated_at = ? WHERE id = ?`)
    .bind(status, expiresAt, status === 'active' ? now : null, now, row.id)
    .run();
  return c.json({ ok: true, status });
});

productRoutes.post('/products/:id/renew', async (c) => {
  const { row, db } = await loadOwnedProduct(c, c.req.param('id'));
  if (row.status !== 'expired' && row.status !== 'paused' && row.status !== 'sold') {
    throw apiError(400, 'Only expired, paused or sold listings can be renewed');
  }
  const now = nowIso();
  await db
    .prepare(
      `UPDATE products SET status = 'active', published_at = ?, expires_at = ?, updated_at = ? WHERE id = ?`,
    )
    .bind(now, addDays(LISTING_DAYS), now, row.id)
    .run();
  return c.json({ ok: true, status: 'active' });
});

productRoutes.get('/seller/products', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  const url = new URL(c.req.url);
  const { page, limit } = pageParams(url, 20);
  const status = url.searchParams.get('status');
  const search = url.searchParams.get('q')?.trim();
  const where = ['p.seller_id = ?', 'p.deleted_at IS NULL'];
  const binds: unknown[] = [user.id];
  if (status) {
    where.push('p.status = ?');
    binds.push(status);
  }
  if (search) {
    where.push('lower(p.title) LIKE ?');
    binds.push(`%${search.toLowerCase()}%`);
  }
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const total = await db
    .prepare(`SELECT COUNT(*) AS total FROM products p ${whereSql}`)
    .bind(...binds)
    .first<{ total: number }>();
  const { results } = await db
    .prepare(`${PRODUCT_SELECT} ${whereSql} ORDER BY p.created_at DESC LIMIT ? OFFSET ?`)
    .bind(...binds, limit, (page - 1) * limit)
    .all<ProductRow>();
  const products = await attachImages(db, results.map((r) => mapProduct(r)));
  return c.json({
    products,
    pagination: {
      page,
      limit,
      total: Number(total?.total ?? 0),
      totalPages: Math.max(1, Math.ceil(Number(total?.total ?? 0) / limit)),
    },
  });
});
