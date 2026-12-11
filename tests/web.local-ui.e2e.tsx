// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

configure({ asyncUtilTimeout: 20_000 });

const SEED = readFileSync('web/public/demo/local-seed.json', 'utf8');
const SEED_DATA = JSON.parse(SEED);
const PRODUCT = SEED_DATA.tables.products.find((product: any) => product.status === 'active');
const PASSWORD = 'Souq!Demo2026';

// vitest.local.config.ts injects VITE_LOCAL_MODE=1 for this suite.
let modules: {
  App: typeof import('../web/src/App').App;
  I18nProvider: typeof import('../web/src/lib/i18n').I18nProvider;
  AuthProvider: typeof import('../web/src/lib/auth').AuthProvider;
  ToastProvider: typeof import('../web/src/lib/toast').ToastProvider;
  CatalogProvider: typeof import('../web/src/lib/catalog').CatalogProvider;
  CartProvider: typeof import('../web/src/lib/cart').CartProvider;
  localRequest: typeof import('../web/src/lib/local/api').localRequest;
  clearSession: typeof import('../web/src/lib/local/auth').clearSession;
  resetLocalDatabase: typeof import('../web/src/lib/local/db').resetLocalDatabase;
};

beforeAll(async () => {
  if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
  Element.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('local-seed.json')) return new Response(SEED, { status: 200, headers: { 'Content-Type': 'application/json' } });
      throw new Error(`Unexpected network call in local mode: ${url}`);
    }),
  );
  modules = {
    App: (await import('../web/src/App')).App,
    ...(await import('../web/src/lib/i18n')),
    ...(await import('../web/src/lib/auth')),
    ...(await import('../web/src/lib/toast')),
    ...(await import('../web/src/lib/catalog')),
    ...(await import('../web/src/lib/cart')),
    ...(await import('../web/src/lib/local/db')),
    ...(await import('../web/src/lib/local/auth')),
    ...(await import('../web/src/lib/local/api')),
  } as unknown as typeof modules;
  expect(modules.App).toBeTruthy();
});

beforeEach(async () => {
  cleanup();
  modules.clearSession();
  await modules.resetLocalDatabase();
  localStorage.clear();
});

afterEach(() => cleanup());

function renderAt(path: string) {
  const { App, I18nProvider, AuthProvider, ToastProvider, CatalogProvider, CartProvider } = modules;
  return render(
    <MemoryRouter initialEntries={[path]}>
      <I18nProvider initialLocale="fr">
        <ToastProvider>
          <AuthProvider>
            <CatalogProvider>
              <CartProvider>
                <App />
              </CartProvider>
            </CatalogProvider>
          </AuthProvider>
        </ToastProvider>
      </I18nProvider>
    </MemoryRouter>,
  );
}

async function signIn(email = 'amina@souq.dz', password = PASSWORD) {
  renderAt('/login');
  fireEvent.change((await screen.findByLabelText(/Adresse e-mail/i, { selector: '#login-email' })) as HTMLInputElement, { target: { value: email } });
  fireEvent.change((await screen.findByLabelText('Mot de passe', { selector: '#login-password' })) as HTMLInputElement, { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: /^Connexion$/i }));
  await waitFor(() => expect(document.querySelector('#login-email')).toBeNull(), { timeout: 20_000 });
  return modules.localRequest<any>('GET', '/auth/me', {});
}

describe('local-first app on the static build', () => {
  it('renders the seeded catalogue without any API server', async () => {
    renderAt('/products');
    expect(await screen.findByText('Paire de chandeliers en laiton', {}, { timeout: 20_000 })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Annonces/i })).toBeTruthy();
    const image = document.querySelector('img[src*="/media/products/"]') as HTMLImageElement | null;
    expect(image?.getAttribute('src')).toMatch(/^\/souq\/media\/products\//);
    expect(screen.queryByText(/requires the SOUQ API|nécessite l’API SOUQ/i)).toBeNull();
  }, 30_000);

  it('renders a category landing page from the local catalogue', async () => {
    renderAt('/category/home-furniture');
    expect(await screen.findByRole('heading', { name: /Maison & Meubles/i }, { timeout: 20_000 })).toBeTruthy();
    expect(screen.queryByText(/Catégorie introuvable|404/i)).toBeNull();
  }, 30_000);

  it('signs a demo account in and shows the buyer dashboard', async () => {
    const me = await signIn('amina@souq.dz');
    expect(me.user.email).toBe('amina@souq.dz');
    await waitFor(() => expect(screen.queryByText(/Requise|Connexion requise/i)).toBeNull());
  }, 30_000);

  it('registers a new account and keeps it after a reload', async () => {
    renderAt('/register');
    fireEvent.change(await screen.findByLabelText(/Nom complet/i), { target: { value: 'Nadia Test' } });
    fireEvent.change(document.querySelector('#reg-email') as HTMLInputElement, { target: { value: 'nadia@example.dz' } });
    fireEvent.change(document.querySelector('#reg-phone') as HTMLInputElement, { target: { value: '0550000000' } });
    fireEvent.change(document.querySelector('#reg-password') as HTMLInputElement, { target: { value: 'LocalDemo123' } });
    fireEvent.change(document.querySelector('#reg-confirm') as HTMLInputElement, { target: { value: 'LocalDemo123' } });
    fireEvent.click(screen.getByLabelText(/conditions/i));
    fireEvent.click(screen.getByRole('button', { name: /Créer mon compte/i }));
    await waitFor(() => expect(document.querySelector('#reg-email')).toBeNull(), { timeout: 20_000 });
    cleanup();
    modules.clearSession();
    const me = await signIn('nadia@example.dz', 'LocalDemo123');
    expect(me.user.fullName).toBe('Nadia Test');
  }, 45_000);

  it('renders public pages and the buyer account area from local data', async () => {
    for (const path of ['/products', `/product/${PRODUCT.slug}`, '/stores', '/store/atelier-casbah', '/categories', '/about', '/contact', '/faq', '/safety', '/privacy', '/terms', '/cart']) {
      const view = renderAt(path);
      try {
        await waitFor(() => expect(view.container.querySelector('h1')).toBeTruthy(), { timeout: 20_000 });
        await waitFor(() => expect(screen.queryByText('Chargement…')).toBeNull(), { timeout: 20_000 });
      } catch (error) {
        console.log('PUBLIC PAGE FAILED', path, document.body.textContent?.slice(0, 300));
        throw error;
      }
      cleanup();
    }

    await modules.localRequest('POST', '/auth/login', {}, { email: 'amina@souq.dz', password: PASSWORD });
    for (const path of ['/account', '/account/profile', '/account/favorites', '/account/purchases', '/account/messages', '/account/reviews', '/account/settings']) {
      const view = renderAt(path);
      await waitFor(() => expect(view.container.querySelector('h1')).toBeTruthy(), { timeout: 20_000 });
      await waitFor(() => expect(screen.queryByText('Chargement…')).toBeNull(), { timeout: 20_000 });
      cleanup();
    }
  }, 90_000);

  it('renders every seller and admin dashboard from local data', async () => {
    await modules.localRequest('POST', '/auth/login', {}, { email: 'boutique.casbah@souq.dz', password: PASSWORD });
    for (const path of ['/seller', '/seller/listings', '/seller/listings/new', '/seller/orders', '/seller/reviews', '/seller/stats', '/seller/settings']) {
      const view = renderAt(path);
      await waitFor(() => expect(view.container.querySelector('h1')).toBeTruthy(), { timeout: 20_000 });
      await waitFor(() => expect(screen.queryByText('Chargement…')).toBeNull(), { timeout: 20_000 });
      cleanup();
    }

    await modules.localRequest('POST', '/auth/logout', {});
    await modules.localRequest('POST', '/auth/login', {}, { email: 'admin@souq.dz', password: PASSWORD });
    for (const path of ['/admin', '/admin/users', '/admin/listings', '/admin/categories', '/admin/orders', '/admin/reviews', '/admin/reports', '/admin/messages', '/admin/settings', '/admin/logs']) {
      const view = renderAt(path);
      await waitFor(() => expect(view.container.querySelector('h1')).toBeTruthy(), { timeout: 20_000 });
      await waitFor(() => expect(screen.queryByText('Chargement…')).toBeNull(), { timeout: 20_000 });
      cleanup();
    }
  }, 90_000);

  it('checks out the cart and records a real local order', async () => {
    await modules.localRequest('POST', '/auth/login', {}, { email: 'amina@souq.dz', password: PASSWORD });
    const before = await modules.localRequest<any>('GET', '/orders', {});
    localStorage.setItem('souq_cart_v1', JSON.stringify([{ productId: PRODUCT.id, addedAt: new Date().toISOString() }]));
    renderAt('/cart');
    expect(await screen.findByText(new RegExp(PRODUCT.title.slice(0, 12)), {}, { timeout: 20_000 })).toBeTruthy();
    fireEvent.change(document.querySelector('#cart-name') as HTMLInputElement, { target: { value: 'Amina Cherif' } });
    fireEvent.change(document.querySelector('#cart-phone') as HTMLInputElement, { target: { value: '0550000000' } });
    fireEvent.change(document.querySelector('#cart-address') as HTMLInputElement, { target: { value: '12 rue Didouche Mourad' } });
    fireEvent.change(document.querySelector('#cart-city') as HTMLSelectElement, { target: { value: 'Alger' } });
    fireEvent.click(screen.getByRole('button', { name: /^Commander$/ }));
    await waitFor(() => expect(screen.queryByText(/Votre panier est vide/i)).toBeNull(), { timeout: 15_000 });
    const orders = await modules.localRequest<any>('GET', '/orders', {});
    expect(orders.orders.length).toBe(before.orders.length + 1);
    expect(orders.orders[0].buyerId).toBe('usr_buyer_amina');
    await waitFor(() => expect(JSON.parse(localStorage.getItem('souq_cart_v1') ?? '[]')).toHaveLength(0), { timeout: 10_000 });
  }, 45_000);
});
