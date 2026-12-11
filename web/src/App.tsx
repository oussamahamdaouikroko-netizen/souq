import { useEffect } from 'react';
import { Route, Routes, useLocation, Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Layout } from './components/Layout';
import { RequireAdmin, RequireAuth, RequireSeller } from './components/Guards';
import { useI18n } from './lib/i18n';
import { usePageMeta } from './lib/seo';

import HomePage from './pages/Home';
import CartPage from './pages/CartPage';
import ProductsPage, { SearchPage } from './pages/Products';
import CategoryPage from './pages/Category';
import CategoriesPage from './pages/Categories';
import ProductDetailPage from './pages/ProductDetail';
import SellerStorePage, { SellersPage } from './pages/Stores';
import { AboutPage, ContactPage, FaqPage, SafetyPage } from './pages/StaticPages';
import { PrivacyPage, TermsPage } from './pages/LegalPages';
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from './pages/AuthPages';
import { BuyerDashboardPage, FavoritesPage, MessagesPage, MyReviewsPage, ProfilePage, PurchasesPage, SettingsPage } from './pages/account/AccountPages';
import SellerDashboardPage from './pages/seller/SellerDashboard';
import SellerListingsPage from './pages/seller/Listings';
import ProductFormPage from './pages/seller/ProductForm';
import SellerOrdersPage from './pages/seller/SellerOrders';
import SellerReviewsPage from './pages/seller/SellerReviews';
import SellerStatsPage from './pages/seller/SellerStats';
import StoreSettingsPage from './pages/seller/StoreSettings';
import AdminDashboardPage from './pages/admin/AdminDashboard';
import AdminUsersPage from './pages/admin/AdminUsers';
import AdminListingsPage from './pages/admin/AdminListings';
import AdminCategoriesPage from './pages/admin/AdminCategories';
import AdminOrdersPage from './pages/admin/AdminOrders';
import AdminReviewsPage from './pages/admin/AdminReviews';
import AdminReportsPage from './pages/admin/AdminReports';
import AdminInboxPage from './pages/admin/AdminInbox';
import AdminSettingsPage from './pages/admin/AdminSettings';
import AdminLogsPage from './pages/admin/AdminLogs';

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname, search]);
  return null;
}

function NotFoundPage() {
  const { t } = useI18n();
  usePageMeta({ title: t('notFound.title') });
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-16 text-center">
      <div className="max-w-md">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-sand text-clay">
          <Compass size={24} />
        </span>
        <p className="mt-5 font-display text-6xl font-semibold text-ink">404</p>
        <h1 className="mt-2 font-display text-2xl text-ink">{t('notFound.title')}</h1>
        <p className="mt-2 text-sm text-muted">{t('notFound.body')}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link to="/" className="btn btn-primary">{t('notFound.cta')}</Link>
          <Link to="/products" className="btn btn-outline">{t('nav.products')}</Link>
        </div>
      </div>
    </div>
  );
}

export function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          {/* ---------------------------------------------------- public */}
          <Route index element={<HomePage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="category/:slug" element={<CategoryPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="product/:slug" element={<ProductDetailPage />} />
          <Route path="stores" element={<SellersPage />} />
          <Route path="store/:slug" element={<SellerStorePage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="faq" element={<FaqPage />} />
          <Route path="safety" element={<SafetyPage />} />
          <Route path="privacy" element={<PrivacyPage />} />
          <Route path="terms" element={<TermsPage />} />

          {/* ---------------------------------------------------- auth */}
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />

          {/* ---------------------------------------------------- buyer */}
          <Route path="account" element={<RequireAuth />}>
            <Route index element={<BuyerDashboardPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="favorites" element={<FavoritesPage />} />
            <Route path="messages" element={<MessagesPage />} />
            <Route path="purchases" element={<PurchasesPage />} />
            <Route path="reviews" element={<MyReviewsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          {/* ---------------------------------------------------- seller */}
          <Route path="seller/listings/new" element={<RequireAuth />}>
            <Route index element={<ProductFormPage />} />
          </Route>
          <Route path="seller/listings/:id/edit" element={<RequireAuth />}>
            <Route index element={<ProductFormPage />} />
          </Route>
          <Route path="seller" element={<RequireSeller />}>
            <Route index element={<SellerDashboardPage />} />
            <Route path="listings" element={<SellerListingsPage />} />
            <Route path="orders" element={<SellerOrdersPage />} />
            <Route path="messages" element={<MessagesPage area="seller" />} />
            <Route path="reviews" element={<SellerReviewsPage />} />
            <Route path="stats" element={<SellerStatsPage />} />
            <Route path="settings" element={<StoreSettingsPage />} />
          </Route>

          {/* ---------------------------------------------------- admin */}
          <Route path="admin" element={<RequireAdmin />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="listings" element={<AdminListingsPage />} />
            <Route path="categories" element={<AdminCategoriesPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="reviews" element={<AdminReviewsPage />} />
            <Route path="reports" element={<AdminReportsPage />} />
            <Route path="messages" element={<AdminInboxPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
            <Route path="logs" element={<AdminLogsPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </>
  );
}
