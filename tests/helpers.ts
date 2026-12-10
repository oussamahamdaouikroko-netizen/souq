import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../server/app';
import { LocalStorage } from '../server/lib/storage-node';
import { NodeD1 } from '../server/lib/db';
import type { AppConfig } from '../server/lib/context';

export interface TestContext {
  app: ReturnType<typeof createApp>;
  db: NodeD1;
  sqlite: DatabaseSync;
}

/** Boots an isolated, fully migrated database and the real Hono application. */
export function createTestContext(): TestContext {
  const dir = mkdtempSync(join(tmpdir(), 'souq-test-'));
  const sqlite = new DatabaseSync(join(dir, 'souq.db'));
  sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  for (const file of readdirSync(join(process.cwd(), 'migrations')).filter((f) => f.endsWith('.sql')).sort()) {
    sqlite.exec(readFileSync(join(process.cwd(), 'migrations', file), 'utf8'));
  }
  const db = new NodeD1(sqlite);
  seedCatalog(sqlite);
  const config: AppConfig = {
    appOrigin: 'http://localhost',
    isProduction: false,
    sessionDays: 30,
    allowDevReset: true,
  };
  const app = createApp({ db, storage: new LocalStorage(), config });
  return { app, db, sqlite };
}

/** Minimal catalogue fixture: categories, subcategories and public settings. */
function seedCatalog(sqlite: DatabaseSync) {
  const now = new Date().toISOString();
  const categories = [
    ['cat_meuble', 'meubles', 'Furniture', 'Mobilier', 'أثاث', 'armchair', 1],
    ['cat_elec', 'electronique', 'Electronics', 'Électronique', 'إلكترونيات', 'smartphone', 2],
    ['cat_mode', 'mode', 'Fashion', 'Mode', 'أزياء', 'shirt', 3],
  ];
  for (const [id, slug, en, fr, ar, icon, order] of categories) {
    sqlite
      .prepare(
        `INSERT INTO categories (id, slug, name_en, name_fr, name_ar, icon, sort_order, is_active, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,1,?,?)`,
      )
      .run(id as string, slug as string, en as string, fr as string, ar as string, icon as string, order as number, now, now);
  }
  const subs = [
    ['sub_chaise', 'cat_meuble', 'chaises', 'Chairs', 'Chaises', 'كراسي'],
    ['sub_table', 'cat_meuble', 'tables', 'Tables', 'Tables', 'طاولات'],
    ['sub_phone', 'cat_elec', 'telephones', 'Phones', 'Téléphones', 'هواتف'],
    ['sub_manteau', 'cat_mode', 'manteaux', 'Coats', 'Manteaux', 'معاطف'],
  ];
  for (const [id, categoryId, slug, en, fr, ar] of subs) {
    sqlite
      .prepare(
        `INSERT INTO subcategories (id, category_id, slug, name_en, name_fr, name_ar, sort_order, is_active, created_at)
         VALUES (?,?,?,?,?,?,?,1,?)`,
      )
      .run(id as string, categoryId as string, slug as string, en as string, fr as string, ar as string, 1, now);
  }
  sqlite
    .prepare(`INSERT INTO site_settings (key, value, updated_at) VALUES (?,?,?)`)
    .run('site_name', JSON.stringify('SOUQ.COM'), now);
}

export interface ApiResponse<T = any> {
  status: number;
  body: T;
  headers: Headers;
}

export async function call<T = any>(
  app: ReturnType<typeof createApp>,
  method: string,
  path: string,
  options: { token?: string; body?: unknown; headers?: Record<string, string>; cookie?: string } = {},
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'souq-web',
    ...(options.headers ?? {}),
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.cookie) headers.Cookie = options.cookie;
  const response = await app.request(`http://localhost${path}`, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  let body: any = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  return { status: response.status, body, headers: response.headers };
}

export function cookieFrom(response: Headers): string {
  const raw = response.get('set-cookie') ?? '';
  return raw.split(';')[0];
}

export interface TestUser {
  id: string;
  email: string;
  token: string;
  cookie: string;
}

let counter = 0;

export async function registerUser(
  app: ReturnType<typeof createApp>,
  options: { seller?: boolean; password?: string } = {},
): Promise<TestUser> {
  counter += 1;
  const email = `user${counter}-${Date.now()}@example.dz`;
  const password = options.password ?? 'Souq!Test2026';
  const response = await call(app, 'POST', '/api/auth/register', {
    headers: { 'x-forwarded-for': `10.0.0.${counter % 250}` },
    body: {
      email,
      password,
      fullName: `Test User ${counter}`,
      phone: '0550123456',
      becomeSeller: options.seller ?? false,
      acceptTerms: true,
    },
  });
  if (response.status !== 201) throw new Error(`register failed: ${response.status} ${JSON.stringify(response.body)}`);
  return { id: response.body.user.id, email, token: response.body.token, cookie: cookieFrom(response.headers) };
}

export async function firstCategoryId(app: ReturnType<typeof createApp>): Promise<string> {
  const response = await call(app, 'GET', '/api/categories');
  return response.body.categories[0].id;
}

export async function createListing(
  app: ReturnType<typeof createApp>,
  token: string,
  overrides: Record<string, unknown> = {},
): Promise<any> {
  const categoryId = await firstCategoryId(app);
  const response = await call(app, 'POST', '/api/products', {
    token,
    body: {
      title: 'Chaise en bois massif des années 60',
      description: 'Chaise restaurée, structure saine, assise retissée à la main dans notre atelier de la Casbah.',
      categoryId,
      price: 18000,
      condition: 'good',
      city: 'Alger',
      wilaya: 'Alger',
      images: [{ url: '/media/products/p01.webp' }],
      ...overrides,
    },
  });
  if (response.status !== 201) throw new Error(`listing failed: ${response.status} ${JSON.stringify(response.body)}`);
  return response.body.product;
}

export async function makeAdmin(app: ReturnType<typeof createApp>, db: NodeD1, user: TestUser): Promise<void> {
  await db.prepare(`UPDATE users SET role = 'admin' WHERE id = ?`).bind(user.id).run();
}
