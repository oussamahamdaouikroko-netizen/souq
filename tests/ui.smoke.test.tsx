// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../web/src/App';
import { I18nProvider } from '../web/src/lib/i18n';
import { AuthProvider } from '../web/src/lib/auth';
import { ToastProvider } from '../web/src/lib/toast';
import { CatalogProvider } from '../web/src/lib/catalog';
import { CartProvider } from '../web/src/lib/cart';
import type { CurrentUser } from '../web/src/lib/api';

const CATEGORIES = [
  {
    id: 'cat_meuble',
    slug: 'meubles',
    name: { en: 'Furniture', fr: 'Mobilier', ar: 'أثاث' },
    icon: 'armchair',
    sortOrder: 1,
    productCount: 4,
    subcategories: [{ id: 'sub_chaises', categoryId: 'cat_meuble', slug: 'chaises', name: { en: 'Chairs', fr: 'Chaises', ar: 'كراسي' }, sortOrder: 1, productCount: 2 }],
  },
  {
    id: 'cat_elec',
    slug: 'electronique',
    name: { en: 'Electronics', fr: 'Électronique', ar: 'إلكترونيات' },
    icon: 'smartphone',
    sortOrder: 2,
    productCount: 2,
    subcategories: [],
  },
];

const BUYER: CurrentUser = {
  id: 'usr_test',
  email: 'amina@souq.dz',
  role: 'user',
  isSeller: false,
  fullName: 'Amina Cherif',
  avatarUrl: null,
  locale: 'fr',
  store: null,
  profile: { phone: '0550112233', bio: null, city: 'Alger', wilaya: 'Alger', address: null, locale: 'fr' },
  counts: { favorites: 2, unreadConversations: 1, unreadNotifications: 1, purchases: 1, listings: 0 },
};

const ADMIN: CurrentUser = { ...BUYER, id: 'usr_admin', email: 'admin@souq.dz', role: 'admin', fullName: 'Admin SOUQ', isSeller: false };

const SELLER: CurrentUser = {
  ...BUYER,
  id: 'usr_seller',
  email: 'atelier@souq.dz',
  fullName: 'Atelier Casbah',
  isSeller: true,
  counts: { ...BUYER.counts, listings: 3 },
  store: {
    id: 'str_casbah',
    slug: 'atelier-casbah',
    name: 'Atelier Casbah',
    description: 'Mobilier restauré à Alger.',
    city: 'Alger',
    wilaya: 'Alger',
    phone: '0550112233',
    email: 'atelier@souq.dz',
    logoUrl: null,
    coverUrl: null,
    responseTime: '24h',
    verified: true,
    rating: 4.8,
    ratingCount: 12,
    stats: { active: 3, sold: 1, reviews: 12 },
  },
};

const PRODUCT = {
  id: 'prd_1',
  slug: 'chaise-scandinave-teck',
  title: 'Chaise scandinave en teck — 1962',
  description: 'Chaise restaurée dans notre atelier, structure saine, assise retissée à la main.',
  price: 28000,
  isNegotiable: true,
  condition: 'good',
  brand: 'Fritz Hansen',
  city: 'Alger',
  wilaya: 'Alger',
  status: 'active',
  isFeatured: true,
  isDemo: false,
  viewCount: 42,
  favoriteCount: 5,
  contactPreference: 'chat',
  publishedAt: '2026-11-01T10:00:00.000Z',
  expiresAt: '2026-12-31T10:00:00.000Z',
  createdAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-11-01T10:00:00.000Z',
  category: { id: 'cat_meuble', slug: 'meubles', name: { en: 'Furniture', fr: 'Mobilier', ar: 'أثاث' } },
  subcategory: { id: 'sub_chaises', slug: 'chaises', name: { en: 'Chairs', fr: 'Chaises', ar: 'كراسي' } },
  seller: { id: 'usr_seller', name: 'Atelier Casbah', avatar: null, storeSlug: 'atelier-casbah', storeName: 'Atelier Casbah', rating: 4.8, ratingCount: 12, verified: true, city: 'Alger', joinedAt: '2025-01-10T00:00:00.000Z' },
  primaryImage: '/media/products/p01.webp',
  images: [{ url: '/media/products/p01.webp', alt: 'Chaise' }],
  isFavorite: false,
  reviews: { average: 4.5, count: 2 },
  categoryId: 'cat_meuble',
  subcategoryId: 'sub_chaises',
};

let currentUser: CurrentUser | null = null;

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}

function route(url: URL): Response {
  const path = url.pathname;
  if (path === '/api/auth/me') return json({ user: currentUser });
  if (path === '/api/categories') return json({ categories: CATEGORIES });
  if (path === '/api/settings/public') return json({ settings: { site_name: 'SOUQ.COM', announcement: 'Livraison convenue avec le vendeur.' } });
  if (path === '/api/marketplace/stats') return json({ listings: 4, sellers: 2, cities: 3, completedOrders: 1 });
  if (path === '/api/products') return json({ products: [], pagination: { page: 1, limit: 12, total: 0, totalPages: 1 } });
  if (path === '/api/stores') return json({ stores: [] });
  if (path === '/api/auth/notifications') return json({ notifications: [] });
  if (path === '/api/favorites') return json({ products: [] });
  if (path === '/api/orders') return json({ orders: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } });
  if (path === '/api/reviews/pending') return json({ pending: [] });
  if (path === '/api/reviews/mine') return json({ reviews: [] });
  if (path === '/api/conversations') return json({ conversations: [] });
  if (path === '/api/seller/overview')
    return json({
      store: { id: 'str_casbah', slug: 'atelier-casbah', name: 'Atelier Casbah', verified: true, rating: 4.8, ratingCount: 12 },
      listings: { active: 3, paused: 0, sold: 1, draft: 0, expired: 0 },
      orders: { pending: 1, confirmed: 0, shipped: 0, completed: 2, cancelled: 0 },
      views: 420,
      favorites: 18,
      revenue: 120000,
      ratingAverage: 4.8,
      ratingCount: 12,
      unreadMessages: 2,
      recentOrders: [],
      topListings: [],
    });
  if (path === '/api/seller/stats') return json({ dailyViews: [], monthlySales: [], conditions: [], categories: [], enquiries: 0 });
  if (path === '/api/seller/reviews') return json({ reviews: [] });
  if (path === '/api/seller/store')
    return json({
      store: {
        id: 'str_casbah',
        slug: 'atelier-casbah',
        name: 'Atelier Casbah',
        description: 'Mobilier restauré à Alger.',
        city: 'Alger',
        wilaya: 'Alger',
        phone: '0550112233',
        email: 'atelier@souq.dz',
        logoUrl: null,
        coverUrl: null,
        responseTime: '24h',
        verified: true,
        rating: 4.8,
        ratingCount: 12,
        stats: { active: 3, sold: 1, reviews: 12 },
      },
    });
  if (path === '/api/seller/products') return json({ products: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } });
  if (path === '/api/admin/products') return json({ products: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } });
  if (path === '/api/admin/categories') return json({ categories: CATEGORIES });
  if (path === '/api/admin/reports') return json({ reports: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } });
  if (path === '/api/admin/reviews') return json({ reviews: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } });
  if (path === '/api/admin/orders') return json({ orders: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } });
  if (path === '/api/admin/logs') return json({ logs: [], pagination: { page: 1, limit: 30, total: 0, totalPages: 1 } });
  if (path === '/api/products/chaise-scandinave-teck') return json({ product: PRODUCT });
  if (path === '/api/products/chaise-scandinave-teck/reviews') return json({ reviews: [] });
  if (path === '/api/products/chaise-scandinave-teck/similar') return json({ products: [] });
  if (path === '/api/categories/meubles') return json({ category: CATEGORIES[0], products: [], pagination: { page: 1, limit: 12, total: 0, totalPages: 1 } });
  if (path === '/api/admin/overview') return json({ totals: {}, latestUsers: [], latestOrders: [], openReports: [] });
  if (path === '/api/admin/users') return json({ users: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } });
  if (path === '/api/admin/contact-messages') return json({ messages: [] });
  if (path === '/api/admin/settings') return json({ settings: {} });
  return json({ error: 'Not found in test fixtures' }, 404);
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <I18nProvider initialLocale="fr">
        <MemoryRouterProviderIgnore>
          <ToastProvider>
            <AuthProvider>
              <CatalogProvider>
                <CartProvider>
                  <App />
                </CartProvider>
              </CatalogProvider>
            </AuthProvider>
          </ToastProvider>
        </MemoryRouterProviderIgnore>
      </I18nProvider>
    </MemoryRouter>,
  );
}

// Keep a single router: AuthProvider uses no router hooks, so the nested
// component is only a placeholder to keep JSX readable.
function MemoryRouterProviderIgnore({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

beforeAll(() => {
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
  class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  Object.defineProperty(window, 'IntersectionObserver', { writable: true, value: Observer });
  Object.defineProperty(window, 'ResizeObserver', { writable: true, value: Observer });
});

beforeEach(() => {
  currentUser = null;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    return Promise.resolve(route(url));
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('interface utilisateur', () => {
  it('renders the French homepage with hero, categories and marketplace sections', async () => {
    renderAt('/');
    expect(await screen.findByText('Des objets qui ont une histoire.')).toBeTruthy();
    expect(screen.getAllByText('Mobilier').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Vintage, seconde main/i).length).toBeGreaterThan(0);
  });

  it('renders the catalogue page with filters', async () => {
    renderAt('/products');
    expect(await screen.findByRole('heading', { name: 'Toutes les annonces' })).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/Aucune annonce ne correspond/i)).toBeTruthy());
  });

  it('renders the login form with demo accounts', async () => {
    renderAt('/login');
    expect(await screen.findByRole('heading', { name: 'Bon retour parmi nous' })).toBeTruthy();
    expect(screen.getAllByLabelText(/E-mail/i).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /Connexion/i }).length).toBeGreaterThan(0);
    expect(screen.getByText('admin@souq.dz')).toBeTruthy();
  });

  it('renders the registration form', async () => {
    renderAt('/register');
    expect(await screen.findByRole('heading', { name: /Créer votre compte SOUQ/i })).toBeTruthy();
    expect(screen.getByLabelText(/Nom complet/i)).toBeTruthy();
  });

  it('renders the static pages (about, FAQ, privacy, terms)', async () => {
    const about = renderAt('/about');
    expect(await screen.findByRole('heading', { name: 'Notre histoire' })).toBeTruthy();
    about.unmount();

    renderAt('/privacy');
    expect(await screen.findByRole('heading', { name: 'Politique de confidentialité' })).toBeTruthy();
    expect(screen.getAllByText('1. Responsable du traitement').length).toBeGreaterThan(0);
  });

  it('renders the FAQ and terms pages', async () => {
    const faq = renderAt('/faq');
    expect(await screen.findByRole('heading', { name: 'Questions fréquentes' })).toBeTruthy();
    faq.unmount();

    renderAt('/terms');
    expect(await screen.findByRole('heading', { name: /Conditions générales/i })).toBeTruthy();
    expect(screen.getAllByText('5. Commandes et paiement').length).toBeGreaterThan(0);
  });

  it('shows a real 404 page for unknown routes', async () => {
    renderAt('/route-inconnue');
    expect(await screen.findByText('404')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Cette page est introuvable' })).toBeTruthy();
  });

  it('redirects anonymous visitors away from the account area', async () => {
    renderAt('/account');
    expect(await screen.findByRole('heading', { name: 'Bon retour parmi nous' })).toBeTruthy();
  });

  it('renders the buyer dashboard for a signed-in user', async () => {
    currentUser = BUYER;
    renderAt('/account');
    expect(await screen.findByRole('heading', { name: /Bonjour, Amina/i })).toBeTruthy();
    expect(screen.getAllByText('Mes achats').length).toBeGreaterThan(0);
  });

  it('blocks a non-admin user from the admin area', async () => {
    currentUser = BUYER;
    renderAt('/admin');
    expect(await screen.findByText('Accès refusé')).toBeTruthy();
  });

  it('renders a product detail page with offer and safety blocks', async () => {
    renderAt('/product/chaise-scandinave-teck');
    expect(await screen.findByRole('heading', { name: /Chaise scandinave en teck/i })).toBeTruthy();
    expect(screen.getAllByText(/28\s?000/).length).toBeGreaterThan(0);
  });

  it('renders the category landing page', async () => {
    renderAt('/category/meubles');
    expect(await screen.findByRole('heading', { name: /Mobilier/i })).toBeTruthy();
  });

  it('renders every buyer account page for a signed-in user', async () => {
    currentUser = BUYER;
    for (const path of ['/account/profile', '/account/favorites', '/account/purchases', '/account/reviews', '/account/settings']) {
      const view = renderAt(path);
      await waitFor(() => expect(screen.queryByText('Cette page est introuvable')).toBeNull());
      view.unmount();
    }
  });

  it('renders every seller page for a seller account', async () => {
    currentUser = SELLER;
    for (const path of ['/seller', '/seller/listings', '/seller/listings/new', '/seller/orders', '/seller/reviews', '/seller/stats', '/seller/settings']) {
      const view = renderAt(path);
      await waitFor(() => expect(screen.queryByText('Cette page est introuvable')).toBeNull());
      view.unmount();
    }
  });

  it('renders every admin page for an administrator', async () => {
    currentUser = ADMIN;
    for (const path of ['/admin', '/admin/users', '/admin/listings', '/admin/categories', '/admin/orders', '/admin/reviews', '/admin/reports', '/admin/messages', '/admin/settings', '/admin/logs']) {
      const view = renderAt(path);
      await waitFor(() => expect(screen.queryByText('Cette page est introuvable')).toBeNull());
      view.unmount();
    }
  });

  it('renders every public marketing page without a 404', async () => {
    for (const path of ['/about', '/contact', '/faq', '/safety', '/stores', '/categories']) {
      const view = renderAt(path);
      await waitFor(() => expect(screen.queryByText('Cette page est introuvable')).toBeNull());
      view.unmount();
    }
  });

  it('renders the admin dashboard for an administrator', async () => {
    currentUser = ADMIN;
    renderAt('/admin');
    expect(await screen.findByRole('heading', { name: 'Administration SOUQ' })).toBeTruthy();
    expect(screen.getAllByText('Utilisateurs').length).toBeGreaterThan(0);
  });
});
