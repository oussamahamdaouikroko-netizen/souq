import { Hono } from 'hono';
import type { HonoEnv } from '../lib/context';
import { deps } from '../lib/context';
import { apiError, forbidden, notFound } from '../lib/errors';
import { requireUser } from '../lib/guards';
import { newId, nowIso, pageParams } from '../lib/core';
import { orderSchema, orderStatusSchema, reviewSchema, reviewResponseSchema } from '../lib/validation';
import { notify, recalcStoreRating } from '../lib/queries';
import { checkRateLimit } from '../lib/rate-limit';
import type { D1DatabaseLike } from '../lib/db';

export const orderRoutes = new Hono<HonoEnv>();

function orderNumber() {
  const d = new Date();
  const ym = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  return `SQ-${ym}-${crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

async function loadOrder(c: any, id: string) {
  const db = deps(c).db as D1DatabaseLike;
  const user = requireUser(c);
  const order = await db.prepare(`SELECT * FROM orders WHERE id = ? OR order_number = ?`).bind(id, id).first<Record<string, any>>();
  if (!order) throw notFound('Order');
  if (order.buyer_id !== user.id && order.seller_id !== user.id && user.role !== 'admin') {
    throw forbidden('You are not allowed to view this order');
  }
  return { order, user, db };
}

async function orderDetail(db: D1DatabaseLike, order: Record<string, any>) {
  const items = await db
    .prepare(
      `SELECT oi.*, p.slug AS product_slug FROM order_items oi LEFT JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ?`,
    )
    .bind(order.id)
    .all<Record<string, any>>();
  const buyer = await db
    .prepare(`SELECT up.full_name, up.phone, u.email FROM users u LEFT JOIN user_profiles up ON up.user_id = u.id WHERE u.id = ?`)
    .bind(order.buyer_id)
    .first<Record<string, any>>();
  const seller = await db
    .prepare(
      `SELECT up.full_name, u.email, st.slug AS store_slug, st.name AS store_name, st.phone AS store_phone
         FROM users u LEFT JOIN user_profiles up ON up.user_id = u.id
    LEFT JOIN seller_stores st ON st.user_id = u.id
        WHERE u.id = ?`,
    )
    .bind(order.seller_id)
    .first<Record<string, any>>();
  return {
    id: order.id,
    orderNumber: order.order_number,
    status: order.status,
    paymentMethod: order.payment_method,
    paymentStatus: order.payment_status,
    subtotal: order.subtotal_dzd,
    shipping: order.shipping_dzd,
    total: order.total_dzd,
    createdAt: order.created_at,
    updatedAt: order.updated_at,
    delivery: {
      name: order.delivery_name,
      phone: order.delivery_phone,
      address: order.delivery_address,
      city: order.delivery_city,
    },
    notes: order.notes,
    buyerId: order.buyer_id,
    sellerId: order.seller_id,
    buyer: { name: buyer?.full_name ?? 'Buyer', phone: buyer?.phone ?? null, email: buyer?.email },
    seller: {
      name: seller?.full_name ?? 'Seller',
      storeSlug: seller?.store_slug ?? null,
      storeName: seller?.store_name ?? null,
      phone: seller?.store_phone ?? null,
      email: seller?.email,
    },
    items: items.results.map((i) => ({
      id: i.id,
      productId: i.product_id,
      slug: i.product_slug,
      title: i.title_snapshot,
      price: i.price_dzd,
      quantity: i.quantity,
      image: i.image_snapshot,
    })),
  };
}

orderRoutes.post('/orders', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  if (!(await checkRateLimit(db, `order:${user.id}`, 15, 3600))) {
    throw apiError(429, 'Too many order attempts. Please try again later.');
  }
  const data = orderSchema.parse(await c.req.json());
  const product = await db
    .prepare(
      `SELECT p.*, (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order LIMIT 1) AS image
         FROM products p WHERE p.id = ? AND p.deleted_at IS NULL`,
    )
    .bind(data.productId)
    .first<Record<string, any>>();
  if (!product) throw notFound('Product');
  if (product.seller_id === user.id) throw apiError(400, 'You cannot buy your own listing');
  if (product.status !== 'active') throw apiError(409, 'This listing is no longer available');

  const id = newId('ord');
  const number = orderNumber();
  const now = nowIso();
  const total = product.price_dzd * 1;
  await db
    .prepare(
      `INSERT INTO orders (id, order_number, buyer_id, seller_id, status, payment_method, payment_status,
        subtotal_dzd, shipping_dzd, total_dzd, delivery_name, delivery_phone, delivery_address, delivery_city, notes, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .bind(
      id,
      number,
      user.id,
      product.seller_id,
      'pending',
      data.paymentMethod,
      'unpaid',
      total,
      0,
      total,
      data.deliveryName,
      data.deliveryPhone,
      data.deliveryAddress,
      data.deliveryCity,
      data.notes ?? null,
      now,
      now,
    )
    .run();
  await db
    .prepare(
      `INSERT INTO order_items (id, order_id, product_id, title_snapshot, price_dzd, quantity, image_snapshot)
       VALUES (?,?,?,?,?,?,?)`,
    )
    .bind(newId('oit'), id, product.id, product.title, product.price_dzd, 1, product.image ?? null)
    .run();
  // Reserve the item immediately — a vintage item is usually unique.
  await db.prepare(`UPDATE products SET status = 'sold', updated_at = ? WHERE id = ?`).bind(now, product.id).run();

  await notify(
    db,
    product.seller_id,
    'order',
    'New order received',
    `${user.fullName} ordered "${product.title}" — ${number}`,
    `/seller/orders`,
  );
  await notify(
    db,
    user.id,
    'order',
    'Order placed',
    `Your order ${number} has been placed. The seller will confirm shortly.`,
    `/account/purchases`,
  );
  const order = await db.prepare(`SELECT * FROM orders WHERE id = ?`).bind(id).first<Record<string, any>>();
  return c.json({ order: await orderDetail(db, order!) }, 201);
});

orderRoutes.get('/orders', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  const url = new URL(c.req.url);
  const { page, limit } = pageParams(url, 20);
  const side = url.searchParams.get('side') === 'seller' ? 'seller_id' : 'buyer_id';
  const status = url.searchParams.get('status');
  const where = [`${side} = ?`];
  const binds: unknown[] = [user.id];
  if (status) {
    where.push('status = ?');
    binds.push(status);
  }
  const { results } = await db
    .prepare(`SELECT * FROM orders WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
    .bind(...binds, limit, (page - 1) * limit)
    .all<Record<string, any>>();
  const total = await db
    .prepare(`SELECT COUNT(*) AS total FROM orders WHERE ${where.join(' AND ')}`)
    .bind(...binds)
    .first<{ total: number }>();
  const orders = await Promise.all(results.map((o) => orderDetail(db, o)));
  return c.json({
    orders,
    pagination: {
      page,
      limit,
      total: Number(total?.total ?? 0),
      totalPages: Math.max(1, Math.ceil(Number(total?.total ?? 0) / limit)),
    },
  });
});

orderRoutes.get('/orders/:id', async (c) => {
  const { order, db } = await loadOrder(c, c.req.param('id'));
  return c.json({ order: await orderDetail(db, order) });
});

orderRoutes.patch('/orders/:id/status', async (c) => {
  const { order, user, db } = await loadOrder(c, c.req.param('id'));
  const data = orderStatusSchema.parse(await c.req.json());
  const isSeller = order.seller_id === user.id;
  const isBuyer = order.buyer_id === user.id;
  const isAdmin = user.role === 'admin';
  const next = data.status;
  const current = order.status as string;

  const sellerAllowed: Record<string, string[]> = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['shipped', 'cancelled'],
    shipped: ['completed'],
  };
  const buyerAllowed: Record<string, string[]> = {
    pending: ['cancelled'],
    shipped: ['completed'],
  };
  if (current === next) throw apiError(400, 'Order is already in this state');
  const allowed = isAdmin
    ? true
    : isSeller
      ? (sellerAllowed[current] ?? []).includes(next)
      : isBuyer
        ? (buyerAllowed[current] ?? []).includes(next)
        : false;
  if (!allowed) throw forbidden(`Cannot change an order from ${current} to ${next}`);

  const now = nowIso();
  let paymentStatus = order.payment_status as string;
  if (next === 'completed') paymentStatus = 'paid';
  if (next === 'refunded') paymentStatus = 'refunded';
  if (data.paymentStatus && isAdmin) paymentStatus = data.paymentStatus;

  await db
    .prepare(`UPDATE orders SET status = ?, payment_status = ?, updated_at = ? WHERE id = ?`)
    .bind(next, paymentStatus, now, order.id)
    .run();

  if (next === 'cancelled' || next === 'refunded') {
    const item = await db
      .prepare(`SELECT product_id FROM order_items WHERE order_id = ? LIMIT 1`)
      .bind(order.id)
      .first<{ product_id: string }>();
    if (item?.product_id) {
      await db
        .prepare(
          `UPDATE products SET status = 'active', updated_at = ? WHERE id = ? AND status = 'sold' AND deleted_at IS NULL`,
        )
        .bind(now, item.product_id)
        .run();
    }
  }

  const target = isBuyer ? order.seller_id : order.buyer_id;
  await notify(
    db,
    target,
    'order',
    `Order ${order.order_number} is now ${next}`,
    isSeller ? 'The seller updated your order.' : 'The buyer updated the order.',
    isBuyer ? '/seller/orders' : '/account/purchases',
  );

  const updated = await db.prepare(`SELECT * FROM orders WHERE id = ?`).bind(order.id).first<Record<string, any>>();
  return c.json({ order: await orderDetail(db, updated!) });
});

/* ------------------------------------------------------------------ reviews */

orderRoutes.post('/reviews', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  const data = reviewSchema.parse(await c.req.json());
  const order = await db
    .prepare(`SELECT * FROM orders WHERE id = ? AND buyer_id = ?`)
    .bind(data.orderId, user.id)
    .first<Record<string, any>>();
  if (!order) throw notFound('Order');
  if (order.status !== 'completed') throw apiError(403, 'You can only review completed purchases');
  const item = await db
    .prepare(`SELECT product_id FROM order_items WHERE order_id = ? LIMIT 1`)
    .bind(order.id)
    .first<{ product_id: string }>();
  if (!item?.product_id) throw apiError(400, 'This order has no reviewable item');
  const existing = await db.prepare(`SELECT id FROM reviews WHERE order_id = ?`).bind(order.id).first();
  if (existing) throw apiError(409, 'You already reviewed this order');

  const id = newId('rev');
  const now = nowIso();
  await db
    .prepare(
      `INSERT INTO reviews (id, product_id, order_id, buyer_id, seller_id, rating, comment, status, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,'published',?,?)`,
    )
    .bind(id, item.product_id, order.id, user.id, order.seller_id, data.rating, data.comment, now, now)
    .run();
  await recalcStoreRating(db, order.seller_id);
  await notify(
    db,
    order.seller_id,
    'review',
    'You received a new review',
    `${data.rating}/5 — ${data.comment.slice(0, 90)}`,
    `/seller/reviews`,
  );
  return c.json({ ok: true, id }, 201);
});

orderRoutes.get('/reviews/mine', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  const { results } = await db
    .prepare(
      `SELECT r.id, r.rating, r.comment, r.seller_response, r.created_at, r.order_id,
              p.title, p.slug,
              (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order LIMIT 1) AS image
         FROM reviews r JOIN products p ON p.id = r.product_id
        WHERE r.buyer_id = ? ORDER BY r.created_at DESC`,
    )
    .bind(user.id)
    .all<Record<string, any>>();
  return c.json({
    reviews: results.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      sellerResponse: r.seller_response,
      createdAt: r.created_at,
      orderId: r.order_id,
      product: { title: r.title, slug: r.slug, image: r.image },
    })),
  });
});

orderRoutes.get('/reviews/pending', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  const { results } = await db
    .prepare(
      `SELECT o.id AS order_id, o.order_number, o.created_at, oi.title_snapshot, oi.price_dzd, oi.image_snapshot,
              p.slug, p.id AS product_id
         FROM orders o
         JOIN order_items oi ON oi.order_id = o.id
    LEFT JOIN products p ON p.id = oi.product_id
    LEFT JOIN reviews r ON r.order_id = o.id
        WHERE o.buyer_id = ? AND o.status = 'completed' AND r.id IS NULL
        ORDER BY o.created_at DESC`,
    )
    .bind(user.id)
    .all<Record<string, any>>();
  return c.json({
    pending: results.map((r) => ({
      orderId: r.order_id,
      orderNumber: r.order_number,
      createdAt: r.created_at,
      product: { id: r.product_id, title: r.title_snapshot, slug: r.slug, price: r.price_dzd, image: r.image_snapshot },
    })),
  });
});

orderRoutes.post('/reviews/:id/respond', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  const data = reviewResponseSchema.parse(await c.req.json());
  const review = await db.prepare(`SELECT * FROM reviews WHERE id = ?`).bind(c.req.param('id')).first<Record<string, any>>();
  if (!review) throw notFound('Review');
  if (review.seller_id !== user.id && user.role !== 'admin') throw forbidden('Only the seller can respond to this review');
  if (review.seller_response) throw apiError(409, 'You already responded to this review');
  await db
    .prepare(`UPDATE reviews SET seller_response = ?, updated_at = ? WHERE id = ?`)
    .bind(data.response, nowIso(), review.id)
    .run();
  await notify(
    db,
    review.buyer_id,
    'review',
    'The seller responded to your review',
    data.response.slice(0, 120),
    `/product/${review.product_id}`,
  );
  return c.json({ ok: true });
});
