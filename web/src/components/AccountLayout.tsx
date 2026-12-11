import type { ReactNode } from 'react';
import { NavLink, Link } from 'react-router-dom';
import clsx from 'clsx';
import {
  LayoutDashboard,
  User,
  Heart,
  MessageCircle,
  ShoppingBag,
  Star,
  Settings,
  Store,
  Package,
  Plus,
  BarChart3,
  Users,
  ShieldAlert,
  Tags,
  Receipt,
  ScrollText,
  CircleHelp,
} from 'lucide-react';
import { useI18n } from '../lib/i18n';
import type { TranslationKey } from '../lib/translations';
import { useAuth } from '../lib/auth';

type Area = 'buyer' | 'seller' | 'admin';

export function AccountLayout({
  area,
  title,
  subtitle,
  children,
  action,
}: {
  area: Area;
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  const { t } = useI18n();
  const { user } = useAuth();

  const buyerLinks: { to: string; label: TranslationKey; icon: ReactNode }[] = [
    { to: '/account', label: 'nav.dashboard', icon: <LayoutDashboard size={16} /> },
    { to: '/account/profile', label: 'nav.myProfile', icon: <User size={16} /> },
    { to: '/account/favorites', label: 'nav.favorites', icon: <Heart size={16} /> },
    { to: '/cart', label: 'nav.cart', icon: <ShoppingBag size={16} /> },
    { to: '/account/purchases', label: 'nav.purchases', icon: <ShoppingBag size={16} /> },
    { to: '/account/messages', label: 'nav.messages', icon: <MessageCircle size={16} /> },
    { to: '/account/reviews', label: 'nav.reviews', icon: <Star size={16} /> },
    { to: '/account/settings', label: 'nav.settings', icon: <Settings size={16} /> },
  ];

  const sellerLinks: { to: string; label: TranslationKey; icon: ReactNode }[] = [
    { to: '/seller', label: 'nav.dashboard', icon: <LayoutDashboard size={16} /> },
    { to: '/seller/listings', label: 'nav.myListings', icon: <Package size={16} /> },
    { to: '/seller/listings/new', label: 'nav.addListing', icon: <Plus size={16} /> },
    { to: '/seller/orders', label: 'nav.sellerOrders', icon: <ShoppingBag size={16} /> },
    { to: '/seller/messages', label: 'nav.messages', icon: <MessageCircle size={16} /> },
    { to: '/seller/reviews', label: 'nav.reviews', icon: <Star size={16} /> },
    { to: '/seller/stats', label: 'nav.statistics', icon: <BarChart3 size={16} /> },
    { to: '/seller/settings', label: 'nav.storeSettings', icon: <Store size={16} /> },
  ];

  const adminLinks: { to: string; label: TranslationKey; icon: ReactNode }[] = [
    { to: '/admin', label: 'nav.adminOverview', icon: <LayoutDashboard size={16} /> },
    { to: '/admin/users', label: 'nav.adminUsers', icon: <Users size={16} /> },
    { to: '/admin/listings', label: 'nav.adminProducts', icon: <Package size={16} /> },
    { to: '/admin/categories', label: 'nav.adminCategories', icon: <Tags size={16} /> },
    { to: '/admin/reports', label: 'nav.adminReports', icon: <ShieldAlert size={16} /> },
    { to: '/admin/reviews', label: 'nav.adminReviews', icon: <Star size={16} /> },
    { to: '/admin/orders', label: 'nav.adminTransactions', icon: <Receipt size={16} /> },
    { to: '/admin/settings', label: 'nav.adminSettings', icon: <Settings size={16} /> },
    { to: '/admin/logs', label: 'nav.adminLogs', icon: <ScrollText size={16} /> },
  ];

  const links = area === 'admin' ? adminLinks : area === 'seller' ? sellerLinks : buyerLinks;

  return (
    <div className="container-page py-8 md:py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1.5">
            {area === 'admin' ? t('nav.adminSpace') : area === 'seller' ? t('nav.sellerSpace') : t('nav.account')}
          </p>
          <h1 className="h-display text-2xl text-ink sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>

      <div className="grid gap-6 lg:grid-cols-[15rem_1fr] xl:grid-cols-[16rem_1fr]">
        <aside className="lg:sticky lg:top-36 lg:self-start">
          <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-line bg-cream p-1.5 lg:flex-col">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/account' || link.to === '/seller' || link.to === '/admin'}
                className={({ isActive }) =>
                  clsx(
                    'flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition lg:text-[13px]',
                    isActive ? 'bg-ink text-cream shadow-soft' : 'text-ink-soft hover:bg-sand',
                  )
                }
              >
                {link.icon}
                <span className="whitespace-nowrap">{t(link.label)}</span>
              </NavLink>
            ))}
          </div>
          {area === 'buyer' && user?.isSeller && (
            <Link to="/seller" className="mt-3 hidden items-center gap-2 rounded-xl border border-clay/20 bg-clay/5 px-3.5 py-3 text-xs font-semibold text-clay-dark hover:bg-clay/10 lg:flex">
              <Store size={15} />
              {t('nav.sellerSpace')}
            </Link>
          )}
          {area === 'seller' && (
            <div className="mt-3 hidden rounded-xl border border-line bg-cream p-3.5 text-xs text-muted lg:block">
              <p className="flex items-center gap-1.5 font-semibold text-ink-soft">
                <CircleHelp size={14} /> {t('product.safetyTitle')}
              </p>
              <p className="mt-1.5 leading-relaxed">{t('product.safetyBody')}</p>
            </div>
          )}
          {area === 'admin' && (
            <div className="mt-3 hidden rounded-xl border border-clay/20 bg-clay/5 p-3.5 text-xs leading-relaxed text-clay-dark lg:block">
              {t('admin.noAccess')}
            </div>
          )}
        </aside>

        <div className="min-w-0">
          <div className="animate-fade">{children}</div>
        </div>
      </div>
    </div>
  );
}
