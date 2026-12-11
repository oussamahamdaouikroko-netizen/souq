import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Handshake,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { api, type Product, type Store } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { asset } from '../lib/asset';
import { useCatalog } from '../lib/catalog';
import { useAuth } from '../lib/auth';
import { ProductCard } from '../components/ProductCard';
import { CategoryIcon } from '../components/CategoryIcon';
import { SectionHeader, SkeletonCards, Stars } from '../components/ui';
import { usePageMeta } from '../lib/seo';

interface Stats {
  listings: number;
  sellers: number;
  sold: number;
  categories: number;
  reviews: number;
}

const collectionTheme = {
  fr: [
    { title: 'Années 60', note: 'Teck, courbes et élégance scandinave' },
    { title: 'Années 80', note: 'Denim brut, néon et objets cultes' },
    { title: 'Pièces uniques', note: 'Chinées à la main, une seule disponible' },
  ],
  en: [
    { title: 'The Sixties', note: 'Teak, curves and Scandinavian ease' },
    { title: 'The Eighties', note: 'Raw denim, neon and cult objects' },
    { title: 'One of a kind', note: 'Hand-picked, only one available' },
  ],
  ar: [
    { title: 'الستينيات', note: 'خشب الساج وانحناءات أنيقة' },
    { title: 'الثمانينيات', note: 'جينز خام وقطع أيقونية' },
    { title: 'قطع فريدة', note: 'منتقاة يدويًا، واحدة فقط' },
  ],
};

export default function HomePage() {
  const { t, locale, localizedName, formatPrice } = useI18n();
  const { categories } = useCatalog();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [trending, setTrending] = useState<Product[]>([]);
  const [recent, setRecent] = useState<Product[]>([]);
  const [offers, setOffers] = useState<Product[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');

  usePageMeta({
    title: 'SOUQ.COM — Vintage, seconde main et pièces rares en Algérie',
    description:
      'Achetez et vendez des objets vintage, de seconde main et de collection en Algérie : meubles, électronique, mode, véhicules, livres et plus.',
    image: asset('/media/products/p63.webp'),
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'SOUQ.COM',
      url: 'https://souq.com',
      potentialAction: {
        '@type': 'SearchAction',
        target: 'https://souq.com/search?q={search_term_string}',
        'query-input': 'required name=search_term_string',
      },
    },
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [trend, latest, deals, sellerList, marketStats] = await Promise.all([
          api.get<{ products: Product[] }>('/products', { sort: 'popular', limit: 8 }),
          api.get<{ products: Product[] }>('/products', { sort: 'newest', limit: 8 }),
          api.get<{ products: Product[] }>('/products', { negotiable: '1', sort: 'popular', limit: 4 }),
          api.get<{ stores: Store[] }>('/stores', { limit: 4 }),
          api.get<Stats>('/marketplace/stats'),
        ]);
        if (cancelled) return;
        setTrending(trend.products);
        setRecent(latest.products);
        setOffers(deals.products);
        setStores(sellerList.stores);
        setStats(marketStats);
      } catch (error) {
        console.warn('home load failed', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (cat) params.set('category', cat);
    navigate(`/search?${params.toString()}`);
  };

  const featuredCategories = categories.slice(0, 8);
  const themes = collectionTheme[locale as 'fr' | 'en' | 'ar'] ?? collectionTheme.fr;
  const collections = [
    { ...themes[0], image: asset('/media/products/p63.webp'), to: '/category/antiques' },
    { ...themes[1], image: asset('/media/products/p38.webp'), to: '/category/fashion' },
    { ...themes[2], image: asset('/media/products/p80.webp'), to: '/products?sort=popular' },
  ];

  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden border-b border-line/70 bg-paper">
        <div className="pointer-events-none absolute inset-0 grain opacity-70" aria-hidden="true" />
        <div className="pointer-events-none absolute -end-24 -top-24 h-[26rem] w-[26rem] rounded-full bg-clay/10 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -start-32 bottom-0 h-[22rem] w-[22rem] rounded-full bg-olive/10 blur-3xl" aria-hidden="true" />

        <div className="container-page relative grid items-center gap-10 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
          <div className="animate-rise">
            <span className="inline-flex items-center gap-2 rounded-full border border-clay/25 bg-clay/5 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-clay-dark">
              <Sparkles size={13} /> {t('home.heroEyebrow')}
            </span>
            <h1 className="h-display mt-5 text-[2.6rem] leading-[1.02] text-ink sm:text-6xl xl:text-[4.2rem]">
              {t('home.heroTitle')}
            </h1>
            <p className="mt-5 max-w-lg text-[0.95rem] leading-relaxed text-muted sm:text-base">{t('home.heroSubtitle')}</p>

            <form onSubmit={submit} className="mt-7 max-w-xl">
              <div className="flex flex-col gap-2 rounded-2xl border border-line bg-cream p-2 shadow-soft sm:flex-row sm:items-center sm:rounded-full sm:p-1.5">
                <select
                  value={cat}
                  onChange={(e) => setCat(e.target.value)}
                  aria-label={t('nav.categories')}
                  className="rounded-xl border border-line bg-paper px-3 py-2.5 text-xs font-semibold text-ink-soft sm:border-0 sm:border-e sm:border-line sm:bg-transparent sm:py-2"
                >
                  <option value="">{t('search.allCategories')}</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.slug}>
                      {localizedName(category.name)}
                    </option>
                  ))}
                </select>
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={t('search.placeholder')}
                  aria-label={t('common.search')}
                  className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm focus:outline-none"
                />
                <button type="submit" className="btn btn-primary sm:px-6">
                  <Search size={16} /> {t('search.button')}
                </button>
              </div>
            </form>

            <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
              <Stat value={stats?.listings ?? 0} label={t('home.statListings')} />
              <span className="hidden h-8 w-px bg-line sm:block" />
              <Stat value={stats?.sellers ?? 0} label={t('home.statSellers')} />
              <span className="hidden h-8 w-px bg-line sm:block" />
              <Stat value={stats?.sold ?? 0} label={t('home.statSold')} />
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-lg lg:max-w-none">
            <div className="relative overflow-hidden rounded-t-[11rem] rounded-b-3xl border border-line bg-sand shadow-lift">
              <img src={asset('/media/products/p63.webp')} alt="Fauteuil scandinave en teck" className="h-[22rem] w-full object-cover sm:h-[27rem] lg:h-[32rem]" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent p-5 pt-16">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cream/70">Atelier Casbah · Alger</p>
                <div className="mt-1 flex items-end justify-between gap-3">
                  <p className="font-display text-lg text-cream">Fauteuil scandinave, 1962</p>
                  <p className="shrink-0 font-display text-lg text-cream">{formatPrice(85000)}</p>
                </div>
              </div>
            </div>

            <div className="absolute -start-4 bottom-24 hidden w-44 overflow-hidden rounded-2xl border border-line bg-cream p-2.5 shadow-lift sm:block lg:-start-10">
              <img src={asset('/media/products/p46.webp')} alt="Appareil photo argentique" className="h-24 w-full rounded-xl object-cover" />
              <div className="mt-2 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Nikon FM2</p>
                  <p className="text-xs font-semibold text-ink">{formatPrice(45000)}</p>
                </div>
                <span className="grid h-7 w-7 place-items-center rounded-full bg-olive/10 text-olive">
                  <CheckCircle2 size={14} />
                </span>
              </div>
            </div>

            <div className="absolute -end-2 top-10 hidden items-center gap-2 rounded-full border border-line bg-cream px-3.5 py-2 shadow-soft sm:flex lg:-end-6">
              <ShieldCheck size={15} className="text-olive" />
              <span className="text-[11px] font-semibold text-ink-soft">{t('common.verified')}</span>
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="container-page py-14">
        <SectionHeader
          eyebrow={t('nav.browse')}
          title={t('home.featuredCategories')}
          action={
            <Link to="/categories" className="btn btn-outline btn-sm">
              {t('common.seeAll')} <ArrowRight size={14} className="rtl:rotate-180" />
            </Link>
          }
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {featuredCategories.map((category) => (
            <Link
              key={category.id}
              to={`/category/${category.slug}`}
              className="group flex flex-col items-center gap-2.5 rounded-2xl border border-line/70 bg-cream px-2 py-5 text-center transition hover:-translate-y-0.5 hover:border-clay/40 hover:shadow-soft"
            >
              <span className="grid h-11 w-11 place-items-center rounded-full bg-sand text-clay transition group-hover:bg-clay group-hover:text-cream">
                <CategoryIcon name={category.icon} size={19} />
              </span>
              <span className="text-xs font-semibold leading-tight text-ink">{localizedName(category.name)}</span>
              <span className="text-[10px] text-muted">{category.productCount}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* TRENDING */}
      <section className="container-page py-6">
        <SectionHeader
          eyebrow={t('sort.popular')}
          title={t('home.trending')}
          subtitle={t('home.trendingSub')}
          action={
            <Link to="/products?sort=popular" className="btn btn-outline btn-sm">
              {t('common.seeAll')} <ArrowRight size={14} className="rtl:rotate-180" />
            </Link>
          }
        />
        {loading ? <SkeletonCards count={4} /> : <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{trending.slice(0, 8).map((p) => <ProductCard key={p.id} product={p} />)}</div>}
      </section>

      {/* COLLECTIONS */}
      <section className="container-page py-14">
        <SectionHeader eyebrow="Vintage" title={t('home.vintageCollections')} subtitle={t('home.vintageSub')} />
        <div className="grid gap-4 md:grid-cols-3">
          {collections.map((collection) => (
            <Link key={collection.title} to={collection.to} className="group relative overflow-hidden rounded-2xl border border-line shadow-soft">
              <img src={collection.image} alt={collection.title} loading="lazy" className="h-64 w-full object-cover transition duration-500 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/25 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold">{t('common.featured')}</p>
                <h3 className="mt-1 font-display text-2xl text-cream">{collection.title}</h3>
                <p className="mt-1 text-xs text-cream/70">{collection.note}</p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cream">
                  {t('common.seeAll')} <ArrowRight size={12} className="transition group-hover:translate-x-1 rtl:rotate-180" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* RECENT + OFFERS */}
      <section className="container-page py-6">
        <SectionHeader
          eyebrow={t('sort.newest')}
          title={t('home.recent')}
          subtitle={t('home.recentSub')}
          action={
            <Link to="/products" className="btn btn-outline btn-sm">
              {t('common.seeAll')} <ArrowRight size={14} className="rtl:rotate-180" />
            </Link>
          }
        />
        {loading ? (
          <SkeletonCards count={4} />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{recent.slice(0, 8).map((p) => <ProductCard key={p.id} product={p} />)}</div>
        )}
      </section>

      {/* OFFERS BAND */}
      {offers.length > 0 && (
        <section className="container-page py-14">
          <div className="overflow-hidden rounded-3xl border border-clay/20 bg-cream">
            <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[0.85fr_1.6fr] lg:items-center">
              <div>
                <p className="eyebrow mb-2">{t('home.offers')}</p>
                <h2 className="h-display text-2xl text-ink sm:text-3xl">{t('home.offersSub')}</h2>
                <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-olive">
                  <TrendingUp size={14} /> {t('search.negotiableOnly')}
                </p>
                <Link to="/products?negotiable=1" className="btn btn-primary mt-5">
                  {t('common.seeAll')} <ArrowRight size={15} className="rtl:rotate-180" />
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {offers.slice(0, 4).map((p) => (
                  <ProductCard key={p.id} product={p} compact />
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SELLERS */}
      <section className="container-page py-6">
        <SectionHeader
          eyebrow={t('common.verified')}
          title={t('home.sellers')}
          subtitle={t('home.sellersSub')}
          action={
            <Link to="/stores" className="btn btn-outline btn-sm">
              {t('common.seeAll')} <ArrowRight size={14} className="rtl:rotate-180" />
            </Link>
          }
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stores.map((store) => (
            <Link key={store.id} to={`/store/${store.slug}`} className="group overflow-hidden rounded-2xl border border-line bg-cream shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift">
              <div className="relative h-28 bg-sand">
                {store.coverUrl ? <img src={store.coverUrl} alt={store.name} loading="lazy" className="h-full w-full object-cover" /> : null}
                <div className="absolute inset-0 bg-gradient-to-t from-ink/50 to-transparent" />
                <span className="absolute bottom-2 start-3 grid h-10 w-10 place-items-center rounded-full border-2 border-cream bg-ink font-display text-sm font-semibold text-cream">
                  {store.name.slice(0, 1)}
                </span>
              </div>
              <div className="p-4">
                <p className="flex items-center gap-1.5 font-display text-base font-semibold text-ink">
                  <span className="truncate">{store.name}</span>
                  {store.verified && <BadgeCheck size={15} className="shrink-0 text-olive" />}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                  {store.wilaya ?? store.city}
                </p>
                <div className="mt-2 flex items-center justify-between">
                  <Stars value={store.rating ?? 0} count={store.ratingCount ?? 0} />
                  <span className="text-[10px] font-medium text-muted">{store.activeListings ?? 0} {t('store.active')}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="container-page py-16">
        <div className="rounded-3xl border border-line bg-cream p-6 sm:p-10">
          <div className="mx-auto max-w-xl text-center">
            <p className="eyebrow mb-2">{t('home.howItWorks')}</p>
            <h2 className="h-display text-3xl text-ink">{t('home.howItWorks')}</h2>
          </div>
          <div className="mt-9 grid gap-6 md:grid-cols-3">
            {[
              { icon: <Search size={20} />, title: t('home.step1Title'), body: t('home.step1Body') },
              { icon: <MessageCircle size={20} />, title: t('home.step2Title'), body: t('home.step2Body') },
              { icon: <Handshake size={20} />, title: t('home.step3Title'), body: t('home.step3Body') },
            ].map((step, index) => (
              <div key={step.title} className="relative rounded-2xl border border-line/70 bg-paper/60 p-5">
                <span className="absolute end-5 top-4 font-display text-4xl font-semibold text-sand">0{index + 1}</span>
                <span className="grid h-11 w-11 place-items-center rounded-full bg-clay/10 text-clay">{step.icon}</span>
                <h3 className="mt-4 font-display text-lg text-ink">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SELLER CTA */}
      <section className="container-page pb-4">
        <div className="relative overflow-hidden rounded-3xl bg-ink text-cream">
          <img src={asset('/media/products/p31.webp')} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-25" />
          <div className="relative grid gap-6 p-7 sm:p-12 lg:grid-cols-[1.4fr_1fr] lg:items-center">
            <div>
              <p className="eyebrow text-gold">{t('nav.sellerSpace')}</p>
              <h2 className="mt-2 max-w-lg font-display text-3xl leading-tight text-cream sm:text-4xl">{t('home.ctaTitle')}</h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-cream/70">{t('home.ctaBody')}</p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row lg:justify-end">
              <Link to={user ? '/seller/listings/new' : '/register?intent=seller'} className="btn btn-primary btn-lg">
                {t('home.ctaButton')} <ArrowRight size={16} className="rtl:rotate-180" />
              </Link>
              <Link to="/safety" className="btn btn-cream btn-lg">
                {t('nav.safety')}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <p className="font-display text-2xl font-semibold text-ink sm:text-[1.7rem]">{new Intl.NumberFormat('fr-FR').format(value)}</p>
      <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-muted">{label}</p>
    </div>
  );
}
