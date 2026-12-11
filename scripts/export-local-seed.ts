/**
 * Exports the seeded SQLite demo database into the JSON snapshot used by the
 * browser-only (GitHub Pages) build. The snapshot contains no passwords,
 * sessions or password-reset tokens: local demo accounts are created with the
 * public demo password by the client on first run.
 *
 * Usage: npm run local:seed
 */
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const DB_PATH = process.env.SOUQ_DB ?? 'data/souq.db';
const OUT = 'web/public/demo/local-seed.json';
const TABLES = [
  'users',
  'user_profiles',
  'seller_stores',
  'categories',
  'subcategories',
  'products',
  'product_images',
  'product_views',
  'favorites',
  'orders',
  'order_items',
  'conversations',
  'messages',
  'reviews',
  'reports',
  'notifications',
  'contact_messages',
  'newsletter_subscribers',
  'site_settings',
  'admin_logs',
] as const;

const db = new DatabaseSync(DB_PATH, { readOnly: true });
const data: Record<string, unknown[]> = {};

for (const table of TABLES) {
  const rows = db.prepare(`SELECT * FROM ${table}`).all() as Record<string, unknown>[];
  if (table === 'users') {
    for (const row of rows) {
      delete row.password_hash;
      delete row.email_verified;
    }
  }
  data[table] = rows;
}

db.close();

const seed = {
  version: 1,
  generatedAt: new Date().toISOString(),
  note: 'SOUQ demo data exported from the seeded SQLite database. The browser copies these rows into IndexedDB and persists user changes locally.',
  tables: data,
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(seed));
console.log(
  `✓ ${OUT} — ${Object.entries(data)
    .map(([table, rows]) => `${table}:${rows.length}`)
    .join(' ')} — ${(Buffer.byteLength(JSON.stringify(seed)) / 1024).toFixed(0)} KB`,
);
