import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import {
  ChevronDown,
  Globe2,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
  X,
  Settings,
  HelpCircle,
} from 'lucide-react';
import { Logo } from './Logo';
import { CategoryIcon } from './CategoryIcon';
import { useCatalog } from '../lib/catalog';
import { useAuth } from '../lib/auth';
import { useI18n, localeLabels } from '../lib/i18n';
import { api } from '../lib/api';
import { useToast } from '../lib/toast';
import { useCart } from '../lib/cart';
import type { Locale } from '../../../shared/constants';

interface Suggestion {
  type: 'product' | 'category';
  label: string;
  href: string;
  price?: number;
}

export function Header() {
  const { categories, settings } = useCatalog();
  const { user, logout } = useAuth();
  const { t, locale, setLocale, localizedName, formatPrice } = useI18n();
  const { notify } = useToast();
  const { count: cartCount } = useCart();
  const navigate = useNavigate();
  const location = useLocation();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const langRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
    setLangOpen(false);
    setShowSuggestions(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const data = await api.get<{ suggestions: Suggestion[] }>('/suggest', { q: query.trim() });
        setSuggestions(data.suggestions.slice(0, 7));
      } catch {
        setSuggestions([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) setAccountOpen(false);
      if (langRef.current && !langRef.current.contains(event.target as Node)) setLangOpen(false);
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) setShowSuggestions(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (category) params.set('category', category);
    navigate(`/search?${params.toString()}`);
    setShowSuggestions(false);
  };

  const handleLogout = async () => {
    await logout();
    notify(t('nav.logout'));
    navigate('/');
  };

  const navItems = [
    { to: '/products', label: t('nav.products') },
    { to: '/categories', label: t('nav.categories') },
    { to: '/stores', label: t('nav.sellers') },
    { to: '/about', label: t('nav.about') },
    { to: '/safety', label: t('nav.safety') },
  ];

  const unreadMessages = user?.counts.unreadConversations ?? 0;
  const favorites = user?.counts.favorites ?? 0;

  return (
    <header className="sticky top-0 z-50">
      <div className="bg-ink text-cream/80">
        <div className="container-page flex h-8 items-center justify-between gap-4 text-[11px]">
          <p className="truncate">
            <span className="me-2 inline-block h-1.5 w-1.5 rounded-full bg-gold align-middle" />
            {typeof settings.announcement === 'string' && settings.announcement
              ? settings.announcement
              : t('brand.tagline')}
          </p>
          <div className="hidden items-center gap-4 sm:flex">
            {settings.support_phone && <span className="text-cream/60">{String(settings.support_phone)}</span>}
            <Link to="/faq" className="hover:text-cream">
              {t('footer.faq')}
            </Link>
            <Link to="/contact" className="hover:text-cream">
              {t('nav.contact')}
            </Link>
          </div>
        </div>
      </div>

      <div className="border-b border-line/80 bg-paper/95 backdrop-blur-lg">
        <div className="container-page flex h-16 items-center gap-4 md:h-[4.6rem]">
          <button
            type="button"
            className="grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-sand lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Menu"
          >
            <Menu size={20} />
          </button>

          <Logo className="shrink-0" />

          <div ref={searchRef} className="relative hidden flex-1 md:block">
            <form onSubmit={submitSearch} className="flex overflow-hidden rounded-full border border-line bg-cream shadow-soft focus-within:border-clay/60 focus-within:shadow-[0_0_0_3px_rgba(177,80,44,0.12)]">
              <label className="sr-only" htmlFor="search-category">
                {t('nav.categories')}
              </label>
              <select
                id="search-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="max-w-[10.5rem] shrink-0 cursor-pointer border-e border-line bg-transparent px-3.5 text-xs font-semibold text-ink-soft focus:outline-none"
              >
                <option value="">{t('search.allCategories')}</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {localizedName(cat.name)}
                  </option>
                ))}
              </select>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setShowSuggestions(true)}
                placeholder={t('search.placeholder')}
                aria-label={t('common.search')}
                className="min-w-0 flex-1 bg-transparent px-4 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:outline-none"
              />
              <button type="submit" className="m-1 inline-flex items-center gap-1.5 rounded-full bg-clay px-4 text-xs font-bold text-cream transition hover:bg-clay-dark" aria-label={t('search.button')}>
                <Search size={15} />
                <span className="hidden lg:inline">{t('search.button')}</span>
              </button>
            </form>

            {showSuggestions && query.trim().length >= 2 && (
              <div className="absolute inset-x-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-2xl border border-line bg-cream p-1.5 shadow-lift animate-fade">
                {suggestions.length === 0 ? (
                  <p className="px-3 py-2.5 text-xs text-muted">{t('search.noSuggestions')}</p>
                ) : (
                  suggestions.map((s, i) => (
                    <Link
                      key={`${s.href}-${i}`}
                      to={s.href}
                      className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm hover:bg-sand"
                    >
                      <span className="flex items-center gap-2 truncate">
                        {s.type === 'category' ? <CategoryIcon name="landmark" size={14} className="text-clay" /> : <Search size={14} className="text-muted" />}
                        <span className="truncate">{s.label}</span>
                      </span>
                      {typeof s.price === 'number' && <span className="shrink-0 text-xs font-semibold text-clay">{formatPrice(s.price)}</span>}
                    </Link>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="ms-auto flex items-center gap-0.5 sm:gap-1">
            <div ref={langRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setLangOpen((v) => !v)}
                className="flex h-10 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold text-ink-soft hover:bg-sand"
                aria-haspopup="menu"
                aria-expanded={langOpen}
              >
                <Globe2 size={17} />
                <span className="uppercase">{locale}</span>
                <ChevronDown size={13} />
              </button>
              {langOpen && (
                <div className="absolute end-0 top-12 z-50 w-36 overflow-hidden rounded-xl border border-line bg-cream p-1 shadow-lift">
                  {(['fr', 'ar', 'en'] as Locale[]).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        setLocale(code);
                        setLangOpen(false);
                      }}
                      className={clsx('flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs hover:bg-sand', locale === code && 'font-bold text-clay')}
                    >
                      {localeLabels[code]}
                      <span className="uppercase text-muted">{code}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Link to="/account/favorites" className="relative grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-sand" aria-label={t('nav.favorites')}>
              <Heart size={19} />
              {favorites > 0 && (
                <span className="absolute end-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-clay px-1 text-[9px] font-bold text-cream">{favorites}</span>
              )}
            </Link>
            <Link to="/cart" className="relative grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-sand" aria-label={t('nav.cart')}>
              <ShoppingBag size={19} />
              {cartCount > 0 && (
                <span className="absolute end-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-clay px-1 text-[9px] font-bold text-cream">{cartCount}</span>
              )}
            </Link>
            <Link to="/account/messages" className="relative hidden h-10 w-10 place-items-center rounded-full text-ink hover:bg-sand sm:grid" aria-label={t('nav.messages')}>
              <MessageCircle size={19} />
              {unreadMessages > 0 && (
                <span className="absolute end-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-clay px-1 text-[9px] font-bold text-cream">{unreadMessages}</span>
              )}
            </Link>

            {user ? (
              <div ref={accountRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-full border border-line bg-cream py-1 ps-1 pe-2.5 hover:border-clay/40"
                  aria-haspopup="menu"
                  aria-expanded={accountOpen}
                >
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-[11px] font-bold text-cream">
                    {user.fullName.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden max-w-[7rem] truncate text-xs font-semibold lg:block">{user.fullName.split(' ')[0]}</span>
                  <ChevronDown size={13} className="text-muted" />
                </button>
                {accountOpen && (
                  <div className="absolute end-0 top-12 z-50 w-60 overflow-hidden rounded-2xl border border-line bg-cream p-1.5 shadow-lift animate-fade">
                    <div className="border-b border-line px-3 py-2.5">
                      <p className="truncate text-sm font-semibold text-ink">{user.fullName}</p>
                      <p className="truncate text-[11px] text-muted">{user.email}</p>
                    </div>
                    <MenuLink to="/account" icon={<LayoutDashboard size={15} />} label={t('nav.dashboard')} />
                    <MenuLink to="/account/messages" icon={<MessageCircle size={15} />} label={t('nav.messages')} badge={unreadMessages} />
                    <MenuLink to="/account/favorites" icon={<Heart size={15} />} label={t('nav.favorites')} />
                    <MenuLink to="/account/purchases" icon={<Store size={15} />} label={t('nav.purchases')} />
                    <MenuLink to="/account/settings" icon={<Settings size={15} />} label={t('nav.settings')} />
                    {user.isSeller && (
                      <>
                        <div className="my-1 h-px bg-line" />
                        <MenuLink to="/seller" icon={<Store size={15} />} label={t('nav.sellerSpace')} />
                        <MenuLink to="/seller/listings/new" icon={<Plus size={15} />} label={t('nav.addListing')} />
                      </>
                    )}
                    {user.role === 'admin' && (
                      <>
                        <div className="my-1 h-px bg-line" />
                        <MenuLink to="/admin" icon={<ShieldCheck size={15} />} label={t('nav.adminSpace')} />
                      </>
                    )}
                    <div className="my-1 h-px bg-line" />
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-clay hover:bg-clay/5"
                    >
                      <LogOut size={15} />
                      {t('nav.logout')}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link to="/login" className="btn btn-ghost btn-sm hidden sm:inline-flex">
                  {t('nav.login')}
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  <User size={14} />
                  <span className="hidden sm:inline">{t('nav.register')}</span>
                  <span className="sm:hidden">{t('nav.login')}</span>
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* mobile search */}
        <div className="container-page pb-3 md:hidden">
          <form onSubmit={submitSearch} className="flex overflow-hidden rounded-full border border-line bg-cream">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('search.placeholder')}
              aria-label={t('common.search')}
              className="min-w-0 flex-1 bg-transparent px-4 py-2.5 text-sm focus:outline-none"
            />
            <button type="submit" className="m-1 rounded-full bg-clay px-3 text-cream" aria-label={t('search.button')}>
              <Search size={16} />
            </button>
          </form>
        </div>
      </div>

      {/* category strip */}
      <div className="border-b border-line/70 bg-cream/80 backdrop-blur">
        <div className="container-page no-scrollbar flex items-center gap-1 overflow-x-auto py-1.5 text-xs">
          <NavLink
            to="/products"
            end
            className={({ isActive }) =>
              clsx('whitespace-nowrap rounded-full px-3 py-1.5 font-semibold transition', isActive ? 'bg-ink text-cream' : 'text-ink-soft hover:bg-sand')
            }
          >
            {t('nav.products')}
          </NavLink>
          {categories.map((cat) => (
            <NavLink
              key={cat.id}
              to={`/category/${cat.slug}`}
              className={({ isActive }) =>
                clsx(
                  'flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 font-medium transition',
                  isActive ? 'bg-sand text-ink' : 'text-muted hover:bg-sand hover:text-ink',
                )
              }
            >
              <CategoryIcon name={cat.icon} size={13} className="text-clay/80" />
              {localizedName(cat.name)}
            </NavLink>
          ))}
        </div>
      </div>

      {/* mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[80] lg:hidden">
          <button type="button" className="absolute inset-0 bg-ink/50 backdrop-blur-sm" aria-label="Fermer" onClick={() => setMobileOpen(false)} />
          <div className="relative ms-0 h-full w-[86%] max-w-sm overflow-y-auto bg-paper p-5 shadow-lift animate-fade">
            <div className="mb-5 flex items-center justify-between">
              <Logo />
              <button type="button" className="rounded-full p-2 hover:bg-sand" onClick={() => setMobileOpen(false)} aria-label="Close menu">
                <X size={20} />
              </button>
            </div>
            <nav className="space-y-1">
              {navItems.map((item) => (
                <Link key={item.to} to={item.to} className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-sand">
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="my-4 h-px bg-line" />
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted">{t('nav.categories')}</p>
            <div className="grid grid-cols-2 gap-1">
              {categories.slice(0, 8).map((cat) => (
                <Link key={cat.id} to={`/category/${cat.slug}`} className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-ink-soft hover:bg-sand">
                  <CategoryIcon name={cat.icon} size={14} className="text-clay" />
                  <span className="truncate">{localizedName(cat.name)}</span>
                </Link>
              ))}
            </div>
            <div className="my-4 h-px bg-line" />
            {user ? (
              <div className="space-y-1">
                <Link to="/account" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-sand">
                  <LayoutDashboard size={16} /> {t('nav.dashboard')}
                </Link>
                {user.isSeller && (
                  <Link to="/seller" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-sand">
                    <Store size={16} /> {t('nav.sellerSpace')}
                  </Link>
                )}
                {user.role === 'admin' && (
                  <Link to="/admin" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-sand">
                    <ShieldCheck size={16} /> {t('nav.adminSpace')}
                  </Link>
                )}
                <button type="button" onClick={handleLogout} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-clay hover:bg-clay/5">
                  <LogOut size={16} /> {t('nav.logout')}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link to="/login" className="btn btn-outline">{t('nav.login')}</Link>
                <Link to="/register" className="btn btn-primary">{t('nav.register')}</Link>
              </div>
            )}
            <div className="mt-5">
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-muted">{t('common.language')}</p>
              <div className="flex gap-1.5 px-3">
                {(['fr', 'ar', 'en'] as Locale[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLocale(code)}
                    className={clsx('chip flex-1 justify-center', locale === code && 'chip-active')}
                  >
                    {code.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <Link to="/contact" className="mt-5 flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-muted hover:bg-sand">
              <HelpCircle size={14} /> {t('nav.contact')}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

function MenuLink({ to, icon, label, badge }: { to: string; icon: React.ReactNode; label: string; badge?: number }) {
  return (
    <Link to={to} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-ink-soft hover:bg-sand hover:text-ink">
      <span className="text-muted">{icon}</span>
      <span className="flex-1">{label}</span>
      {badge ? <span className="rounded-full bg-clay px-1.5 py-0.5 text-[9px] font-bold text-cream">{badge}</span> : null}
    </Link>
  );
}
