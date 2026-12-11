import { Link, Outlet, useLocation } from 'react-router-dom';
import { Home, Search, Heart, User, Plus, Store } from 'lucide-react';
import clsx from 'clsx';
import { Header } from './Header';
import { Footer } from './Footer';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import { StaticPreviewBanner } from './StaticPreviewBanner';

function MobileTabBar() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { pathname } = useLocation();

  const items = [
    { to: '/', icon: Home, label: t('nav.home'), active: pathname === '/' },
    { to: '/products', icon: Search, label: t('nav.products'), active: pathname.startsWith('/products') || pathname.startsWith('/search') },
    { to: '/seller/listings/new', icon: Plus, label: t('nav.addListing'), center: true, active: pathname.includes('/listings/new') },
    { to: '/account/favorites', icon: Heart, label: t('nav.favorites'), active: pathname.includes('favorites') },
    {
      to: user ? (user.isSeller ? '/seller' : '/account') : '/login',
      icon: user ? (user.isSeller ? Store : User) : User,
      label: user ? t('nav.account') : t('nav.login'),
      active: pathname.startsWith('/account') || pathname.startsWith('/seller'),
    },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-cream/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden" aria-label="Navigation mobile">
      <div className="mx-auto flex max-w-lg items-end justify-around px-2 py-1.5">
        {items.map((item) => (
          <Link
            key={item.label}
            to={item.to}
            className={clsx(
              'flex min-w-14 flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[10px] font-semibold transition',
              item.center ? '-mt-5' : '',
              item.active ? 'text-clay' : 'text-muted hover:text-ink',
            )}
          >
            <span className={clsx('grid place-items-center', item.center ? 'h-11 w-11 rounded-full bg-clay text-cream shadow-lift' : 'h-6')}>
              <item.icon size={item.center ? 21 : 19} />
            </span>
            <span className="truncate">{item.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <StaticPreviewBanner />
      <Header />
      <main className="flex-1 pb-20 md:pb-0">
        <Outlet />
      </main>
      <Footer />
      <MobileTabBar />
    </div>
  );
}
