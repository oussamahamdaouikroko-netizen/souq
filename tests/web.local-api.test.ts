import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { localRequest } from '../web/src/lib/local/api';
import { resetLocalDatabase } from '../web/src/lib/local/db';
import { clearSession } from '../web/src/lib/local/auth';

const seedFile = readFileSync('web/public/demo/local-seed.json', 'utf8');

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => Array.from(map.keys())[index] ?? null,
    removeItem: (key) => void map.delete(key),
    setItem: (key, value) => void map.set(key, String(value)),
  };
}

beforeAll(() => {
  if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
  globalThis.localStorage = memoryStorage();
  globalThis.sessionStorage = memoryStorage();
  globalThis.fetch = (async () => new Response(seedFile, { status: 200 })) as typeof fetch;
  if (typeof FileReader === 'undefined') {
    // Minimal FileReader for the upload route in the Node test environment.
    (globalThis as any).FileReader = class {
      result: string | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsDataURL(file: File) {
        file
          .arrayBuffer()
          .then((buffer) => {
            this.result = `data:${file.type};base64,${Buffer.from(buffer).toString('base64')}`;
            this.onload?.();
          })
          .catch(() => this.onerror?.());
      }
    };
  }
});

beforeEach(async () => {
  clearSession();
  await resetLocalDatabase();
});

const login = async (email: string, password = 'Souq!Demo2026') => localRequest<any>('POST', '/auth/login', {}, { email, password });
const logout = () => localRequest('POST', '/auth/logout', {});

describe('browser local backend', () => {
  it('seeds the catalogue and serves public pages', async () => {
    const { categories } = await localRequest<any>('GET', '/categories', {});
    expect(categories.length).toBeGreaterThan(5);
    const products = await localRequest<any>('GET', '/products', { limit: 60 });
    expect(products.products.length).toBeGreaterThan(20);
    expect(products.products[0].images.length).toBeGreaterThan(0);
    const detail = await localRequest<any>('GET', `/products/${products.products[0].slug}`, {});
    expect(detail.product.title).toBe(products.products[0].title);
    const search = await localRequest<any>('GET', '/products', { q: 'nikon' });
    expect(search.products.every((p: any) => `${p.title} ${p.description}`.toLowerCase().includes('nikon'))).toBe(true);
    const category = await localRequest<any>('GET', `/categories/${categories[0].slug}`, {});
    expect(category.category.id).toBe(categories[0].id);
    expect(category.stats.total).toBeGreaterThan(0);
    expect(category.stats.minPrice).toBeGreaterThan(0);
    await expect(localRequest('GET', '/categories/inconnue', {})).rejects.toMatchObject({ status: 404 });
    const stores = await localRequest<any>('GET', '/stores', { limit: 24 });
    expect(stores.stores.length).toBeGreaterThan(0);
    const store = await localRequest<any>('GET', `/stores/${stores.stores[0].slug}`, {});
    expect(store.store.name).toBe(stores.stores[0].name);
  }, 30_000);

  it('logs in demo accounts and returns a current-user payload', async () => {
    const { user } = await login('amina@souq.dz');
    expect(user.email).toBe('amina@souq.dz');
    expect(user.profile).toBeTruthy();
    const me = await localRequest<any>('GET', '/auth/me', {});
    expect(me.user.id).toBe(user.id);
    await logout();
    const anonymous = await localRequest<any>('GET', '/auth/me', {});
    expect(anonymous.user).toBeNull();
  }, 30_000);

  it('registers a new local account, updates its profile and signs in again', async () => {
    const registered = await localRequest<any>('POST', '/auth/register', {}, {
      email: 'new@souq.dz',
      password: 'LocalDemo123',
      fullName: 'Nadia Local',
      phone: '0555 00 00 00',
      acceptTerms: true,
      locale: 'fr',
    });
    expect(registered.user.email).toBe('new@souq.dz');
    const avatar = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==';
    const patched = await localRequest<any>('PATCH', '/auth/me', {}, {
      fullName: 'Nadia B.',
      phone: '0555 11 11 11',
      city: 'Alger',
      wilaya: 'Alger',
      avatarUrl: avatar,
    });
    expect(patched.user.fullName).toBe('Nadia B.');
    expect(patched.user.avatarUrl).toBe(avatar);
    await logout();
    const again = await login('new@souq.dz', 'LocalDemo123');
    expect(again.user.fullName).toBe('Nadia B.');
  }, 30_000);

  it('creates, edits and deletes a listing with a File API image', async () => {
    const { user } = await login('boutique.casbah@souq.dz');
    const { categories } = await localRequest<any>('GET', '/categories', {});
    const file = new File([Buffer.from('fake-image')], 'photo.png', { type: 'image/png' });
    const form = new FormData();
    form.append('file', file);
    const upload = await localRequest<any>('POST', '/uploads', {}, form);
    expect(upload.url.startsWith('data:image/png;base64,')).toBe(true);

    const created = await localRequest<any>('POST', '/products', {}, {
      title: 'Lampe de bureau artisanale',
      description: 'Lampe en laiton patiné, fonctionnelle, fabriquée à Alger dans les années 1970.',
      categoryId: categories[0].id,
      price: 12500,
      isNegotiable: true,
      condition: 'good',
      city: 'Alger',
      wilaya: 'Alger',
      contactPreference: 'chat',
      images: [{ url: upload.url }],
      status: 'active',
    });
    expect(created.product.seller.id).toBe(user.id);
    expect(created.product.images[0].url).toBe(upload.url);

    const updated = await localRequest<any>('PATCH', `/products/${created.product.id}`, {}, {
      title: 'Lampe de bureau en laiton',
      price: 11000,
    });
    expect(updated.product.price).toBe(11000);

    const sellerList = await localRequest<any>('GET', '/seller/products', { limit: 60 });
    expect(sellerList.products.some((p: any) => p.id === created.product.id)).toBe(true);

    await localRequest('POST', `/products/${created.product.id}/status`, {}, { status: 'paused' });
    const paused = await localRequest<any>('GET', `/products/${created.product.id}`, {});
    expect(paused.product.status).toBe('paused');

    await localRequest('DELETE', `/products/${created.product.id}`, {});
    await expect(localRequest('GET', `/products/${created.product.id}`, {})).rejects.toMatchObject({ status: 404 });
  }, 30_000);

  it('handles favourites, messaging, orders and reviews end to end', async () => {
    await login('amina@souq.dz');
    const products = await localRequest<any>('GET', '/products', { limit: 60 });
    const target = products.products.find((p: any) => p.seller.storeSlug === 'atelier-casbah');
    expect(target).toBeTruthy();

    const favorite = await localRequest<any>('POST', '/favorites', {}, { productId: target.id });
    expect(favorite.isFavorite).toBe(true);
    const favorites = await localRequest<any>('GET', '/favorites', {});
    expect(favorites.products.some((p: any) => p.id === target.id)).toBe(true);

    const conversation = await localRequest<any>('POST', '/conversations', {}, { productId: target.id, body: 'Bonjour, cette pièce est-elle toujours disponible ?' });
    const thread = await localRequest<any>('GET', `/conversations/${conversation.conversationId}`, {});
    expect(thread.conversation.messages.at(-1).body).toContain('toujours disponible');

    const order = await localRequest<any>('POST', '/orders', {}, {
      productId: target.id,
      quantity: 1,
      deliveryName: 'Amina B.',
      deliveryPhone: '0550 00 00 00',
      deliveryAddress: '12 rue Didouche Mourad',
      deliveryCity: 'Alger',
      paymentMethod: 'cod',
    });
    expect(order.order.status).toBe('pending');

    await logout();
    const seller = await login('boutique.casbah@souq.dz');
    expect(seller.user.store.slug).toBe('atelier-casbah');
    await localRequest('PATCH', `/orders/${order.order.id}/status`, {}, { status: 'confirmed' });
    await localRequest('PATCH', `/orders/${order.order.id}/status`, {}, { status: 'shipped' });
    await localRequest('PATCH', `/orders/${order.order.id}/status`, {}, { status: 'completed' });

    await logout();
    await login('amina@souq.dz');
    const pending = await localRequest<any>('GET', '/reviews/pending', {});
    expect(pending.pending.some((p: any) => p.orderId === order.order.id)).toBe(true);
    const review = await localRequest<any>('POST', '/reviews', {}, { orderId: order.order.id, rating: 5, comment: 'Très bien emballé.' });
    expect(review.review.rating).toBe(5);
    const mine = await localRequest<any>('GET', '/reviews/mine', {});
    expect(mine.reviews.length).toBeGreaterThan(0);
  }, 30_000);

  it('serves every seller and admin list used by the dashboards', async () => {
    await login('boutique.casbah@souq.dz');
    const sellerOverview = await localRequest<any>('GET', '/seller/overview', {});
    expect(sellerOverview.store.slug).toBe('atelier-casbah');
    for (const path of ['/seller/stats', '/seller/reviews', '/seller/store', '/seller/products']) {
      await expect(localRequest('GET', path, { limit: 20 })).resolves.toBeTruthy();
    }
    const sellerOrders = await localRequest<any>('GET', '/orders', { side: 'seller', limit: 10 });
    expect(Array.isArray(sellerOrders.orders)).toBe(true);
    await logout();

    await login('admin@souq.dz');
    for (const path of ['/admin/orders', '/admin/reviews', '/admin/reports', '/admin/categories', '/admin/contact-messages', '/admin/logs']) {
      await expect(localRequest('GET', path, { page: 1, limit: 20 })).resolves.toBeTruthy();
    }
    const categories = await localRequest<any>('GET', '/admin/categories', {});
    expect(Array.isArray(categories.categories)).toBe(true);
  }, 30_000);

  it('resets a password locally, stores contact/newsletter messages and exposes them to admin', async () => {
    const forgot = await localRequest<any>('POST', '/auth/forgot-password', {}, { email: 'amina@souq.dz' });
    expect(forgot.devResetUrl).toContain('reset-password?token=');
    const token = String(forgot.devResetUrl).split('token=')[1];
    await localRequest('POST', '/auth/reset-password', {}, { token, password: 'NouveauLocal123' });
    const relogin = await login('amina@souq.dz', 'NouveauLocal123');
    expect(relogin.user.email).toBe('amina@souq.dz');
    await expect(login('amina@souq.dz')).rejects.toMatchObject({ status: 401 });

    await localRequest('POST', '/newsletter', {}, { email: 'lecteur@example.dz', source: 'footer' });
    await localRequest('POST', '/contact', {}, {
      name: 'Karim Test',
      email: 'karim@example.dz',
      subject: 'Question sur une annonce',
      message: 'Bonjour, la lampe est-elle toujours disponible ?',
    });
    await logout();
    await login('admin@souq.dz');
    const inbox = await localRequest<any>('GET', '/admin/contact-messages', { page: 1, limit: 20 });
    expect(inbox.messages.some((message: any) => message.email === 'karim@example.dz')).toBe(true);
    const message = inbox.messages.find((item: any) => item.email === 'karim@example.dz');
    await localRequest('PATCH', `/admin/contact-messages/${message.id}`, {}, { status: 'read' });
    const refreshed = await localRequest<any>('GET', '/admin/contact-messages', { page: 1, limit: 20 });
    expect(refreshed.messages.find((item: any) => item.id === message.id).status).toBe('read');
  }, 30_000);

  it('exposes admin moderation and settings over the local store', async () => {
    await login('admin@souq.dz');
    const overview = await localRequest<any>('GET', '/admin/overview', {});
    expect(overview.totals.users).toBeGreaterThan(5);
    const users = await localRequest<any>('GET', '/admin/users', { page: 1, limit: 20 });
    expect(users.users.length).toBeGreaterThan(0);
    const products = await localRequest<any>('GET', '/admin/products', { page: 1, limit: 20 });
    const first = products.products[0];
    await localRequest('PATCH', `/admin/products/${first.id}`, {}, { isFeatured: !first.isFeatured });
    const settings = await localRequest<any>('GET', '/admin/settings', {});
    expect(settings.settings.site_name).toBeTruthy();
    await localRequest('PUT', '/admin/settings', {}, { site_name: 'SOUQ Démo' });
    const updated = await localRequest<any>('GET', '/settings/public', {});
    expect(updated.settings.site_name).toBe('SOUQ Démo');
    const logs = await localRequest<any>('GET', '/admin/logs', { page: 1, limit: 30 });
    expect(logs.logs.length).toBeGreaterThan(0);
  }, 30_000);

  it('rejects invalid operations without fake success', async () => {
    await login('amina@souq.dz');
    await expect(localRequest('POST', '/orders', {}, { productId: 'missing', quantity: 1 })).rejects.toMatchObject({ status: 404 });
    await expect(localRequest('GET', '/admin/overview', {})).rejects.toMatchObject({ status: 403 });
    await expect(localRequest('POST', '/products', {}, { title: 'x' })).rejects.toBeInstanceOf(Error);
    await logout();
    await expect(localRequest('POST', '/favorites', {}, { productId: 'x' })).rejects.toMatchObject({ status: 401 });
  }, 30_000);
});
