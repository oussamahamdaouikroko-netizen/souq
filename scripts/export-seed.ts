/**
 * Exports the local seeded SQLite database as a SQL file that can be applied
 * to a remote Cloudflare D1 database:
 *
 *   npm run db:seed
 *   npx tsx scripts/export-seed.ts
 *   npx wrangler d1 execute souq-db --remote --file=./data/souq-seed.sql
 */
import { DatabaseSync } from 'node:sqlite';
import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const dbPath = process.env.DB_PATH ?? join(process.cwd(), 'data', 'souq.db');
const outPath = process.env.OUT ?? join(process.cwd(), 'data', 'souq-seed.sql');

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
  'conversations',
  'messages',
  'orders',
  'order_items',
  'reviews',
  'reports',
  'notifications',
  'admin_logs',
  'site_settings',
  'newsletter_subscribers',
  'contact_messages',
];

const quote = (value: unknown): string => {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'NULL';
  if (value instanceof Uint8Array) return `X'${Buffer.from(value).toString('hex')}'`;
  return `'${String(value).replace(/'/g, "''")}'`;
};

async function main() {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  const lines: string[] = [
    '-- SOUQ.COM demo seed for Cloudflare D1',
    `-- generated ${new Date().toISOString()}`,
    '-- Apply with: npx wrangler d1 execute souq-db --remote --file=./data/souq-seed.sql',
    'PRAGMA defer_foreign_keys = ON;',
    'BEGIN;',
  ];

  for (const table of TABLES) {
    const rows = db.prepare(`SELECT * FROM ${table}`).all() as Record<string, unknown>[];
    if (rows.length === 0) continue;
    const columns = Object.keys(rows[0]);
    lines.push(`-- ${table}: ${rows.length} rows`);
    for (const row of rows) {
      lines.push(
        `INSERT OR REPLACE INTO ${table} (${columns.join(', ')}) VALUES (${columns.map((column) => quote(row[column])).join(', ')});`,
      );
    }
  }

  lines.push('COMMIT;', '');
  await mkdir(join(process.cwd(), 'data'), { recursive: true });
  await writeFile(outPath, lines.join('\n'), 'utf8');
  console.log(`✓ Seed SQL written to ${outPath} (${lines.length} lines)`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
