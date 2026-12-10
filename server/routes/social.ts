import { Hono } from 'hono';
import type { HonoEnv } from '../lib/context';
import { deps } from '../lib/context';
import { apiError, forbidden, notFound } from '../lib/errors';
import { requireUser } from '../lib/guards';
import { newId, nowIso } from '../lib/core';
import {
  attachFavoriteState,
  attachImages,
  mapProduct,
  notify,
  PRODUCT_SELECT,
  type ProductRow,
} from '../lib/queries';
import { checkRateLimit } from '../lib/rate-limit';
import { messageSchema, reportSchema, startConversationSchema } from '../lib/validation';
import type { D1DatabaseLike } from '../lib/db';

export const socialRoutes = new Hono<HonoEnv>();

/* ------------------------------------------------------------------ favorites */

socialRoutes.get('/favorites', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  const { results } = await db
    .prepare(
      `${PRODUCT_SELECT}
        JOIN favorites f ON f.product_id = p.id
        WHERE f.user_id = ? AND p.deleted_at IS NULL ORDER BY f.created_at DESC`,
    )
    .bind(user.id)
    .all<ProductRow>();
  const products = await attachImages(db, results.map((r) => mapProduct(r)));
  await attachFavoriteState(db, products, user.id);
  return c.json({ products });
});

socialRoutes.post('/favorites', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  const body = await c.req.json().catch(() => ({}));
  const productId = String(body?.productId ?? '');
  if (!productId) throw apiError(422, 'productId is required');
  const product = await db
    .prepare(`SELECT id, seller_id FROM products WHERE id = ? AND deleted_at IS NULL`)
    .bind(productId)
    .first<{ id: string; seller_id: string }>();
  if (!product) throw notFound('Product');
  await db
    .prepare(`INSERT OR IGNORE INTO favorites (user_id, product_id, created_at) VALUES (?,?,?)`)
    .bind(user.id, productId, nowIso())
    .run();
  await db
    .prepare(
      `UPDATE products SET favorite_count = (SELECT COUNT(*) FROM favorites WHERE product_id = ?) WHERE id = ?`,
    )
    .bind(productId, productId)
    .run();
  return c.json({ ok: true, isFavorite: true });
});

socialRoutes.delete('/favorites/:productId', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  const productId = c.req.param('productId');
  await db.prepare(`DELETE FROM favorites WHERE user_id = ? AND product_id = ?`).bind(user.id, productId).run();
  await db
    .prepare(
      `UPDATE products SET favorite_count = (SELECT COUNT(*) FROM favorites WHERE product_id = ?) WHERE id = ?`,
    )
    .bind(productId, productId)
    .run();
  return c.json({ ok: true, isFavorite: false });
});

/* ------------------------------------------------------------------ messaging */

interface ConversationRow {
  id: string;
  product_id: string;
  buyer_id: string;
  seller_id: string;
  buyer_unread: number;
  seller_unread: number;
  last_message_at: string | null;
  product_title: string;
  product_slug: string;
  product_image: string | null;
  product_price: number;
  product_status: string;
  buyer_name: string | null;
  seller_name: string | null;
  last_message: string | null;
}

socialRoutes.get('/conversations', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  const { results } = await db
    .prepare(
      `SELECT cv.*, p.title AS product_title, p.slug AS product_slug, p.status AS product_status, p.price_dzd AS product_price,
              (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order LIMIT 1) AS product_image,
              bp.full_name AS buyer_name, sp.full_name AS seller_name,
              (SELECT body FROM messages m WHERE m.conversation_id = cv.id AND m.deleted_at IS NULL ORDER BY m.created_at DESC LIMIT 1) AS last_message
         FROM conversations cv
         JOIN products p ON p.id = cv.product_id
    LEFT JOIN user_profiles bp ON bp.user_id = cv.buyer_id
    LEFT JOIN user_profiles sp ON sp.user_id = cv.seller_id
        WHERE cv.buyer_id = ? OR cv.seller_id = ?
        ORDER BY COALESCE(cv.last_message_at, cv.created_at) DESC
        LIMIT 100`,
    )
    .bind(user.id, user.id)
    .all<ConversationRow>();
  return c.json({
    conversations: results.map((row) => {
      const isBuyer = row.buyer_id === user.id;
      return {
        id: row.id,
        role: isBuyer ? 'buyer' : 'seller',
        unread: isBuyer ? row.buyer_unread : row.seller_unread,
        lastMessageAt: row.last_message_at,
        counterpart: { name: isBuyer ? row.seller_name : row.buyer_name, id: isBuyer ? row.seller_id : row.buyer_id },
        product: {
          id: row.product_id,
          title: row.product_title,
          slug: row.product_slug,
          image: row.product_image,
          price: row.product_price,
          status: row.product_status,
        },
        lastMessage: row.last_message,
      };
    }),
  });
});

socialRoutes.post('/conversations', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  if (!(await checkRateLimit(db, `msg:${user.id}`, 120, 3600))) {
    throw apiError(429, 'You are sending messages too quickly');
  }
  const data = startConversationSchema.parse(await c.req.json());
  const product = await db
    .prepare(`SELECT id, seller_id, title FROM products WHERE id = ? AND deleted_at IS NULL`)
    .bind(data.productId)
    .first<{ id: string; seller_id: string; title: string }>();
  if (!product) throw notFound('Product');
  if (product.seller_id === user.id) throw apiError(400, 'You cannot message yourself about your own listing');

  let convo = await db
    .prepare(`SELECT id FROM conversations WHERE product_id = ? AND buyer_id = ? AND seller_id = ?`)
    .bind(product.id, user.id, product.seller_id)
    .first<{ id: string }>();
  const now = nowIso();
  if (!convo) {
    const id = newId('cnv');
    await db
      .prepare(
        `INSERT INTO conversations (id, product_id, buyer_id, seller_id, seller_unread, buyer_unread, last_message_at, created_at)
         VALUES (?,?,?,?,0,0,?,?)`,
      )
      .bind(id, product.id, user.id, product.seller_id, now, now)
      .run();
    convo = { id };
  }
  await db
    .prepare(
      `INSERT INTO messages (id, conversation_id, sender_id, body, is_read, created_at) VALUES (?,?,?,?,0,?)`,
    )
    .bind(newId('msg'), convo.id, user.id, data.body, now)
    .run();
  await db
    .prepare(
      `UPDATE conversations SET last_message_at = ?, seller_unread = seller_unread + 1 WHERE id = ?`,
    )
    .bind(now, convo.id)
    .run();
  await notify(
    db,
    product.seller_id,
    'message',
    'New message about your listing',
    `${user.fullName}: ${data.body.slice(0, 90)}`,
    `/seller/messages?c=${convo.id}`,
  );
  return c.json({ conversationId: convo.id }, 201);
});

async function loadConversation(c: any, id: string) {
  const db = deps(c).db as D1DatabaseLike;
  const user = requireUser(c);
  const row = await db.prepare(`SELECT * FROM conversations WHERE id = ?`).bind(id).first<Record<string, any>>();
  if (!row) throw notFound('Conversation');
  if (row.buyer_id !== user.id && row.seller_id !== user.id && user.role !== 'admin') {
    throw forbidden('You are not a participant in this conversation');
  }
  return { row, user, db };
}

socialRoutes.get('/conversations/:id', async (c) => {
  const { row, user, db } = await loadConversation(c, c.req.param('id'));
  const product = await db
    .prepare(
      `SELECT p.id, p.title, p.slug, p.price_dzd, p.status,
              (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order LIMIT 1) AS image
         FROM products p WHERE p.id = ?`,
    )
    .bind(row.product_id)
    .first<Record<string, unknown>>();
  const { results: messages } = await db
    .prepare(
      `SELECT m.id, m.sender_id, m.body, m.created_at, up.full_name AS sender_name
         FROM messages m LEFT JOIN user_profiles up ON up.user_id = m.sender_id
        WHERE m.conversation_id = ? AND m.deleted_at IS NULL
        ORDER BY m.created_at ASC LIMIT 300`,
    )
    .bind(row.id)
    .all<Record<string, any>>();
  const isBuyer = row.buyer_id === user.id;
  await db
    .prepare(
      `UPDATE conversations SET ${isBuyer ? 'buyer_unread' : 'seller_unread'} = 0 WHERE id = ?`,
    )
    .bind(row.id)
    .run();
  const counterpartId = isBuyer ? row.seller_id : row.buyer_id;
  const counterpart = await db
    .prepare(`SELECT up.full_name, up.avatar_url, up.city, up.wilaya FROM user_profiles up WHERE up.user_id = ?`)
    .bind(counterpartId)
    .first<Record<string, unknown>>();
  return c.json({
    conversation: {
      id: row.id,
      product: product
        ? {
            id: product.id,
            title: product.title,
            slug: product.slug,
            price: product.price_dzd,
            status: product.status,
            image: product.image,
          }
        : null,
      counterpart: {
        id: counterpartId,
        name: counterpart?.full_name ?? 'User',
        avatar: counterpart?.avatar_url ?? null,
        city: counterpart?.city ?? null,
        wilaya: counterpart?.wilaya ?? null,
      },
      messages: messages.map((m) => ({
        id: m.id,
        body: m.body,
        senderName: m.sender_name,
        isMine: m.sender_id === user.id,
        createdAt: m.created_at,
      })),
    },
  });
});

socialRoutes.post('/conversations/:id/messages', async (c) => {
  const { row, user, db } = await loadConversation(c, c.req.param('id'));
  if (!(await checkRateLimit(db, `msg:${user.id}`, 120, 3600))) {
    throw apiError(429, 'You are sending messages too quickly');
  }
  const data = messageSchema.parse(await c.req.json());
  const now = nowIso();
  const id = newId('msg');
  await db
    .prepare(`INSERT INTO messages (id, conversation_id, sender_id, body, is_read, created_at) VALUES (?,?,?,?,0,?)`)
    .bind(id, row.id, user.id, data.body, now)
    .run();
  const isBuyer = row.buyer_id === user.id;
  await db
    .prepare(
      `UPDATE conversations SET last_message_at = ?, ${isBuyer ? 'buyer_unread' : 'seller_unread'} = 0,
        ${isBuyer ? 'seller_unread' : 'buyer_unread'} = ${isBuyer ? 'seller_unread' : 'buyer_unread'} + 1 WHERE id = ?`,
    )
    .bind(now, row.id)
    .run();
  await notify(
    db,
    isBuyer ? row.seller_id : row.buyer_id,
    'message',
    'New message',
    `${user.fullName}: ${data.body.slice(0, 90)}`,
    `/account/messages?c=${row.id}`,
  );
  return c.json({ message: { id, body: data.body, isMine: true, createdAt: now } }, 201);
});

socialRoutes.post('/conversations/:id/read', async (c) => {
  const { row, user, db } = await loadConversation(c, c.req.param('id'));
  const isBuyer = row.buyer_id === user.id;
  await db
    .prepare(`UPDATE conversations SET ${isBuyer ? 'buyer_unread' : 'seller_unread'} = 0 WHERE id = ?`)
    .bind(row.id)
    .run();
  return c.json({ ok: true });
});

/* ------------------------------------------------------------------ reports */

socialRoutes.post('/reports', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  if (!(await checkRateLimit(db, `report:${user.id}`, 10, 3600))) {
    throw apiError(429, 'Too many reports submitted. Please try again later.');
  }
  const data = reportSchema.parse(await c.req.json());
  const product = await db
    .prepare(`SELECT id, seller_id FROM products WHERE id = ? AND deleted_at IS NULL`)
    .bind(data.productId)
    .first<{ id: string; seller_id: string }>();
  if (!product) throw notFound('Product');
  if (product.seller_id === user.id) throw apiError(400, 'You cannot report your own listing');
  const existing = await db
    .prepare(`SELECT id FROM reports WHERE reporter_id = ? AND product_id = ? AND status IN ('open','reviewing')`)
    .bind(user.id, data.productId)
    .first();
  if (existing) throw apiError(409, 'You already reported this listing. Our team is reviewing it.');
  await db
    .prepare(
      `INSERT INTO reports (id, reporter_id, product_id, reason, details, status, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?)`,
    )
    .bind(newId('rpt'), user.id, data.productId, data.reason, data.details ?? null, 'open', nowIso(), nowIso())
    .run();
  return c.json({ ok: true, message: 'Thank you — our moderation team will review this listing.' }, 201);
});

socialRoutes.get('/reports/mine', async (c) => {
  const { db } = deps(c);
  const user = requireUser(c);
  const { results } = await db
    .prepare(
      `SELECT r.id, r.reason, r.status, r.created_at, p.title, p.slug FROM reports r
       LEFT JOIN products p ON p.id = r.product_id
       WHERE r.reporter_id = ? ORDER BY r.created_at DESC`,
    )
    .bind(user.id)
    .all();
  return c.json({ reports: results });
});
