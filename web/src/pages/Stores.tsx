import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BadgeCheck, CalendarDays, Mail, MapPin, MessageCircle, Phone, ShieldCheck, Store as StoreIcon } from 'lucide-react';
import { api, type Product, type Review, type Store } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { ProductCard } from '../components/ProductCard';
import { Avatar, Breadcrumbs, EmptyState, PageLoader, Pagination, SectionHeader, SkeletonCards, Stars, Tabs } from '../components/ui';
import { usePageMeta } from '../lib/seo';

export function SellersPage() {
  const { t, formatDate } = useI18n();
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  usePageMeta({ title: t('home.sellers'), description: t('home.sellersSub') });

  useEffect(() => {
    api
      .get<{ stores: Store[] }>('/stores', { limit: 24 })
      .then((data) => setStores(data.stores))
      .catch(() => setStores([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container-page py-10">
      <h1 className="sr-only">{t('home.sellers')}</h1>
      <SectionHeader eyebrow={t('common.verified')} title={t('home.sellers')} subtitle={t('home.sellersSub')} />
      {loading ? (
        <SkeletonCards count={6} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {stores.map((store) => (
            <Link key={store.id} to={`/store/${store.slug}`} className="group card overflow-hidden transition hover:-translate-y-1 hover:shadow-lift">
              <div className="relative h-36 bg-sand">
                {store.coverUrl && <img src={store.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />}
                <div className="absolute inset-0 bg-gradient-to-t from-ink/60 to-transparent" />
                <span className="absolute bottom-3 start-4 grid h-12 w-12 place-items-center rounded-full border-2 border-cream bg-ink font-display text-lg font-semibold text-cream">
                  {store.name.slice(0, 1)}
                </span>
                {store.verified && (
                  <span className="absolute end-3 top-3 flex items-center gap-1 rounded-full bg-cream/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-olive">
                    <BadgeCheck size={12} /> {t('common.verified')}
                  </span>
                )}
              </div>
              <div className="p-5">
                <h3 className="font-display text-lg font-semibold text-ink">{store.name}</h3>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                  <MapPin size={12} /> {store.city ?? store.wilaya ?? 'Algérie'}
                </p>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted">{store.description}</p>
                <div className="mt-3 flex items-center justify-between">
                  <Stars value={store.rating ?? 0} count={store.ratingCount ?? 0} />
                  <span className="text-[11px] text-muted">{store.activeListings ?? 0} {t('store.active')}</span>
                </div>
                {store.joinedAt && (
                  <p className="mt-2 flex items-center gap-1 text-[10px] text-muted">
                    <CalendarDays size={11} /> {t('common.memberSince')} {formatDate(store.joinedAt, { month: 'long', year: 'numeric' })}
                  </p>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SellerStorePage() {
  const { slug = '' } = useParams();
  const { t, formatDate, formatRelative, formatPrice } = useI18n();
  const [store, setStore] = useState<Store | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [tab, setTab] = useState<'listings' | 'reviews' | 'about'>('listings');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);

  usePageMeta({ title: store?.name, description: store?.description ?? undefined, image: store?.coverUrl ?? undefined });

  useEffect(() => {
    setLoading(true);
    api
      .get<{ store: Store; reviews: Review[] }>(`/stores/${slug}`)
      .then((data) => {
        setStore(data.store);
        setReviews(data.reviews);
      })
      .catch(() => setStore(null))
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    if (!store) return;
    setProductsLoading(true);
    api
      .get<{ products: Product[]; pagination: typeof pagination }>('/products', { store: slug, page, limit: 12, sort: 'newest' })
      .then((data) => {
        setProducts(data.products);
        setPagination(data.pagination);
      })
      .catch(() => setProducts([]))
      .finally(() => setProductsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, page, store?.id]);

  if (loading) return <PageLoader />;
  if (!store) {
    return (
      <div className="container-page py-16">
        <EmptyState title={t('notFound.title')} description={t('notFound.body')} action={<Link to="/stores" className="btn btn-primary">{t('nav.sellers')}</Link>} />
      </div>
    );
  }

  return (
    <div>
      <div className="relative h-52 overflow-hidden bg-ink sm:h-64">
        {store.coverUrl && <img src={store.coverUrl} alt="" className="h-full w-full object-cover opacity-60" />}
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
      </div>
      <div className="container-page">
        <div className="-mt-16 rounded-2xl border border-line bg-cream p-5 shadow-lift sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar name={store.name} src={store.logoUrl} size={64} />
              <div>
                <h1 className="flex items-center gap-2 font-display text-2xl font-semibold text-ink sm:text-3xl">
                  {store.name}
                  {store.verified && <BadgeCheck size={20} className="text-olive" />}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-muted">
                  <span className="flex items-center gap-1">
                    <MapPin size={13} /> {store.city ?? store.wilaya ?? 'Algérie'}
                  </span>
                  <span className="flex items-center gap-1">
                    <StoreIcon size={13} /> {store.stats?.active ?? 0} {t('store.active')}
                  </span>
                  <span className="flex items-center gap-1">
                    <ShieldCheck size={13} /> {store.stats?.sold ?? 0} {t('store.sold')}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <Stars value={store.rating ?? 0} count={store.ratingCount ?? 0} />
                  {store.joinedAt && (
                    <span className="text-[11px] text-muted">
                      {t('common.memberSince')} {formatDate(store.joinedAt, { month: 'long', year: 'numeric' })}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {store.isOwner && (
                <Link to="/seller/settings" className="btn btn-outline btn-sm">
                  {t('nav.storeSettings')}
                </Link>
              )}
              {store.phone && (
                <a href={`tel:${store.phone.replace(/\s/g, '')}`} className="btn btn-cream btn-sm">
                  <Phone size={14} /> {store.phone}
                </a>
              )}
              {store.email && (
                <a href={`mailto:${store.email}`} className="btn btn-outline btn-sm">
                  <Mail size={14} /> {t('store.contact')}
                </a>
              )}
            </div>
          </div>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-ink-soft">{store.description}</p>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted">
            <MessageCircle size={12} /> {t('product.responseTime', { time: store.responseTime ?? '24h' })}
          </p>
        </div>

        <div className="mt-6">
          <Tabs
            tabs={[
              { key: 'listings', label: t('store.listings'), count: store.stats?.active },
              { key: 'reviews', label: t('store.reviews'), count: store.stats?.reviews },
              { key: 'about', label: t('store.about') },
            ]}
            active={tab}
            onChange={(key) => setTab(key as typeof tab)}
            className="w-fit"
          />
        </div>

        {tab === 'listings' && (
          <div className="py-6">
            {productsLoading ? (
              <SkeletonCards count={4} />
            ) : products.length === 0 ? (
              <EmptyState title={t('common.noResults')} description={t('store.noReviews')} />
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                  {products.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
                <Pagination page={pagination.page} totalPages={pagination.totalPages} onChange={setPage} />
              </>
            )}
          </div>
        )}

        {tab === 'reviews' && (
          <div className="py-6">
            {reviews.length === 0 ? (
              <EmptyState title={t('store.noReviews')} />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {reviews.map((review) => (
                  <div key={review.id} className="card p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={review.buyerName ?? 'Buyer'} size={34} />
                        <div>
                          <p className="text-sm font-semibold text-ink">{review.buyerName}</p>
                          <p className="text-[10px] text-muted">{formatRelative(review.createdAt)}</p>
                        </div>
                      </div>
                      <Stars value={review.rating} showValue={false} />
                    </div>
                    {review.comment && <p className="mt-3 text-sm leading-relaxed text-ink-soft">{review.comment}</p>}
                    {review.product?.slug && (
                      <Link to={`/product/${review.product.slug}`} className="mt-2 inline-block text-[11px] font-semibold text-clay hover:underline">
                        {review.product.title}
                      </Link>
                    )}
                    {review.sellerResponse && (
                      <div className="mt-3 rounded-lg border-s-2 border-clay/40 bg-paper px-3 py-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-clay">{t('account.sellerResponse')}</p>
                        <p className="mt-1 text-xs text-ink-soft">{review.sellerResponse}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'about' && (
          <div className="card mt-6 max-w-3xl p-6">
            <h2 className="font-display text-xl text-ink">{t('store.about')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{store.description ?? '—'}</p>
            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl bg-paper p-3">
                <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">{t('common.city')}</dt>
                <dd className="mt-1 font-semibold text-ink">{store.city ?? '—'}</dd>
              </div>
              <div className="rounded-xl bg-paper p-3">
                <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">{t('common.wilaya')}</dt>
                <dd className="mt-1 font-semibold text-ink">{store.wilaya ?? '—'}</dd>
              </div>
              <div className="rounded-xl bg-paper p-3">
                <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">{t('seller.responseTime')}</dt>
                <dd className="mt-1 font-semibold text-ink">{store.responseTime ?? '24h'}</dd>
              </div>
              <div className="rounded-xl bg-paper p-3">
                <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">{t('common.memberSince')}</dt>
                <dd className="mt-1 font-semibold text-ink">{formatDate(store.joinedAt, { month: 'long', year: 'numeric' })}</dd>
              </div>
            </dl>
            <p className="mt-4 text-[11px] text-muted">{formatPrice(0).replace('0', '')} · SOUQ.COM</p>
          </div>
        )}
      </div>
    </div>
  );
}
