/**
 * Tiny IndexedDB layer for the browser-only SOUQ demo.
 *
 * All marketplace data (accounts, listings, favourites, orders, messages,
 * reviews, settings) lives in IndexedDB. The first run copies a snapshot
 * exported from the seeded SQLite database (`web/public/demo/local-seed.json`).
 * Nothing is sent over the network.
 */
import { asset } from '../asset';

export const DB_NAME = 'souq-local';
export const DB_VERSION = 1;

export const STORES = [
  'meta',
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
  'password_resets',
] as const;

export type StoreName = (typeof STORES)[number];

interface SeedRow {
  [key: string]: unknown;
}

interface SeedFile {
  version: number;
  generatedAt: string;
  tables: Record<string, SeedRow[]>;
}

interface MetaRow {
  key: string;
  value: string;
}

const KEY_PATHS: Partial<Record<StoreName, string | string[]>> = {
  meta: 'key',
  users: 'id',
  user_profiles: 'user_id',
  seller_stores: 'id',
  categories: 'id',
  subcategories: 'id',
  products: 'id',
  product_images: 'id',
  product_views: 'id',
  favorites: ['user_id', 'product_id'],
  orders: 'id',
  order_items: 'id',
  conversations: 'id',
  messages: 'id',
  reviews: 'id',
  reports: 'id',
  notifications: 'id',
  contact_messages: 'id',
  newsletter_subscribers: 'email',
  site_settings: 'key',
  admin_logs: 'id',
  password_resets: 'id',
};

const SEED_KEY = 'seed';
const SEED_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;
let memoryMode = false;

/** In-memory fallback used only when IndexedDB is unavailable (private mode, tests). */
const memory = new Map<string, Map<string, unknown>>();

function memoryStore(name: string) {
  let store = memory.get(name);
  if (!store) {
    store = new Map();
    memory.set(name, store);
  }
  return store;
}

function memoryKey(record: SeedRow, path: string | string[] | undefined): string {
  if (Array.isArray(path)) return path.map((key) => String(record[key])).join('|');
  return String(record[path ?? 'id']);
}

function openDb(): Promise<IDBDatabase> {
  if (memoryMode) return Promise.reject(new Error('memory-mode'));
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      memoryMode = true;
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of STORES) {
        if (db.objectStoreNames.contains(name)) continue;
        db.createObjectStore(name, { keyPath: KEY_PATHS[name] ?? 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
    request.onblocked = () => reject(new Error('IndexedDB blocked by another tab'));
  });
  return dbPromise;
}

async function openDatabase(): Promise<IDBDatabase | null> {
  try {
    return await openDb();
  } catch {
    memoryMode = true;
    return null;
  }
}

function asyncRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

export async function getAll<T>(name: StoreName): Promise<T[]> {
  const db = await openDatabase();
  if (!db) return Array.from(memoryStore(name).values()) as T[];
  return asyncRequest(db.transaction(name, 'readonly').objectStore(name).getAll()) as Promise<T[]>;
}

export async function getRecord<T>(name: StoreName, key: IDBValidKey): Promise<T | undefined> {
  const db = await openDatabase();
  if (!db) return memoryStore(name).get(String(key)) as T | undefined;
  return (await asyncRequest(db.transaction(name, 'readonly').objectStore(name).get(key))) as T | undefined;
}

function writeRecords(name: StoreName, records: SeedRow[]): Promise<void> {
  return new Promise((resolve, reject) => {
    openDatabase().then((db) => {
      if (!db) {
        for (const record of records) memoryStore(name).set(memoryKey(record, KEY_PATHS[name]), record);
        resolve();
        return;
      }
      const tx = db.transaction(name, 'readwrite');
      const store = tx.objectStore(name);
      for (const record of records) store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB write aborted'));
    }).catch(reject);
  });
}

export async function putRecord<T extends SeedRow>(name: StoreName, record: T): Promise<void> {
  await writeRecords(name, [record]);
}

export async function putMany<T extends SeedRow>(name: StoreName, records: T[]): Promise<void> {
  if (!records.length) return;
  await writeRecords(name, records);
}

export async function deleteRecord(name: StoreName, key: IDBValidKey): Promise<void> {
  const db = await openDatabase();
  if (!db) {
    memoryStore(name).delete(String(key));
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(name, 'readwrite');
    tx.objectStore(name).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB delete failed'));
  });
}

async function clearStore(name: StoreName): Promise<void> {
  const db = await openDatabase();
  if (!db) {
    memoryStore(name).clear();
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(name, 'readwrite');
    tx.objectStore(name).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB clear failed'));
  });
}

export async function resetLocalDatabase(): Promise<void> {
  for (const name of STORES) await clearStore(name);
  await seedDatabase();
}

/**
 * Copies the exported demo snapshot into IndexedDB exactly once. Subsequent
 * loads keep whatever the visitor created locally.
 */
export async function seedDatabase(): Promise<void> {
  const existing = await getRecord<MetaRow>('meta', SEED_KEY);
  if (existing?.value === String(SEED_VERSION)) return;

  const response = await fetch(asset('/demo/local-seed.json'), { cache: 'no-cache' });
  if (!response.ok) throw new Error('Impossible de charger les données de démonstration locales.');
  const seed = (await response.json()) as SeedFile;

  for (const name of STORES) {
    if (name === 'meta') continue;
    await clearStore(name);
  }

  // A single public hash is reused for the seeded demo accounts: every demo
  // account shares the documented password. Real registrations get their own.
  const { hashPassword } = await import('./auth');
  const demoHash = await hashPassword('Souq!Demo2026');
  const users = (seed.tables.users ?? []).map((user) => ({ ...user, password_hash: demoHash }));

  await putMany('users', users);
  for (const [table, rows] of Object.entries(seed.tables)) {
    if (table === 'users' || !(STORES as readonly string[]).includes(table)) continue;
    await putMany(table as StoreName, rows);
  }
  await putRecord('meta', { key: SEED_KEY, value: String(SEED_VERSION) });
}

export function isMemoryMode(): boolean {
  return memoryMode;
}
