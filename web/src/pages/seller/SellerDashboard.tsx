import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, Eye, Heart, MessageCircle, Package, Plus, ShoppingBag, Star, TrendingUp, Wallet } from 'lucide-react';
import { api } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useAuth } from '../../lib/auth';
import { AccountLayout } from '../../components/AccountLayout';
import { EmptyState, PageLoader, StatCard, Stars } from '../../components/ui';
import { OrderStatusBadge } from '../../components/OrderCard';
import { usePageMeta } from '../../lib/seo';

interface Overview {
  store: { id: string; slug: string; name: string; verified: boolean; rating: number; ratingCount: number };
  listings: Record<string, number>;
  orders: Record<string, number>;
  views: number;
  favorites: number;
  revenue: number;
  ratingAverage: number;
  ratingCount: number;
  unreadMessages: number;
  recentOrders: { id: string; orderNumber: string; status: string; total: number; createdAt: string; buyer: string }[];
  topListings: { id: string; slug: string; title: string; views: number; favorites: number; price: number; status: string; image: string | null }[];
}

export default function SellerDashboardPage() {
  const { t, formatPrice, formatDate } = useI18n();
  const { user } = useAuth();
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  usePageMeta({ title: t('seller.dashboard') });

  useEffect(() => {
    api
      .get<Overview>('/seller/overview')
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AccountLayout
      area="seller"
      title={t('seller.dashboard')}
      subtitle={data?.store.name ?? t('seller.dashboardSub')}
      action={
        <Link to="/seller/listings/new" className="btn btn-primary btn-sm">
          <Plus size={14} /> {t('seller.newListing')}
        </Link>
      }
    >
      {loading ? (
        <PageLoader />
      ) : !data ? (
        <EmptyState title={t('error.title')} description={t('error.body')} />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label={t('seller.views')} value={data.views} icon={<Eye size={16} />} hint={t('seller.dashboardSub')} />
            <StatCard label={t('seller.favorites')} value={data.favorites} icon={<Heart size={16} />} />
            <StatCard label={t('seller.unreadMessages')} value={data.unreadMessages} icon={<MessageCircle size={16} />} tone={data.unreadMessages ? 'clay' : 'cream'} />
            <StatCard label={t('seller.revenue')} value={formatPrice(data.revenue)} icon={<Wallet size={16} />} hint={t('order.status.completed')} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MiniStat label={t('seller.activeListings')} value={data.listings.active ?? 0} tone="olive" to="/seller/listings?status=active" />
            <MiniStat label={t('seller.soldListings')} value={data.listings.sold ?? 0} tone="clay" to="/seller/listings?status=sold" />
            <MiniStat label={t('seller.pausedListings')} value={data.listings.paused ?? 0} tone="sand" to="/seller/listings?status=paused" />
            <MiniStat label={t('seller.pendingOrders')} value={data.orders.pending ?? 0} tone="ink" to="/seller/orders" />
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg text-ink">{t('seller.recentOrders')}</h2>
                <Link to="/seller/orders" className="text-[11px] font-semibold text-clay hover:underline">
                  {t('common.seeAll')}
                </Link>
              </div>
              {data.recentOrders.length === 0 ? (
                <p className="mt-3 text-sm text-muted">{t('order.emptySeller')}</p>
              ) : (
                <ul className="mt-3 divide-y divide-line/70">
                  {data.recentOrders.map((order) => (
                    <li key={order.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div>
                        <p className="text-xs font-bold text-ink">{order.orderNumber}</p>
                        <p className="text-[10px] text-muted">
                          {order.buyer} · {formatDate(order.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <OrderStatusBadge status={order.status} />
                        <span className="text-xs font-semibold text-ink">{formatPrice(order.total)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg text-ink">{t('seller.rating')}</h2>
                <Link to="/seller/reviews" className="text-[11px] font-semibold text-clay hover:underline">
                  {t('seller.reviewsTitle')}
                </Link>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <p className="font-display text-4xl font-semibold text-ink">{data.ratingAverage.toFixed(1)}</p>
                <span className="text-xs text-muted">/ 5</span>
                <Stars value={data.ratingAverage} showValue={false} size={15} />
              </div>
              <p className="mt-1 text-xs text-muted">{data.ratingCount} {t('store.reviews').toLowerCase()}</p>

              <h3 className="mt-5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted">
                <TrendingUp size={13} /> {t('seller.topListings')}
              </h3>
              <ul className="mt-2 space-y-2">
                {data.topListings.slice(0, 3).map((listing) => (
                  <li key={listing.id} className="flex items-center gap-2.5">
                    <div className="h-9 w-9 overflow-hidden rounded-md bg-sand">
                      {listing.image && <img src={listing.image} alt="" className="h-full w-full object-cover" loading="lazy" />}
                    </div>
                    <Link to={`/product/${listing.slug}`} className="min-w-0 flex-1 truncate text-[11px] font-medium text-ink hover:text-clay">
                      {listing.title}
                    </Link>
                    <span className="flex shrink-0 items-center gap-1 text-[10px] text-muted">
                      <Eye size={11} /> {listing.views}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Link to="/seller/stats" className="card flex items-center gap-3 p-4 transition hover:border-clay/40">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-sand text-clay"><BarChart3 size={17} /></span>
              <div>
                <p className="text-xs font-bold text-ink">{t('seller.stats')}</p>
                <p className="text-[10px] text-muted">{t('seller.statsSub')}</p>
              </div>
            </Link>
            <Link to="/seller/listings" className="card flex items-center gap-3 p-4 transition hover:border-clay/40">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-sand text-clay"><Package size={17} /></span>
              <div>
                <p className="text-xs font-bold text-ink">{t('seller.listings')}</p>
                <p className="text-[10px] text-muted">{t('seller.listingsSub')}</p>
              </div>
            </Link>
            <Link to={data.store.slug ? `/store/${data.store.slug}` : '/seller/settings'} className="card flex items-center gap-3 p-4 transition hover:border-clay/40">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-sand text-clay"><Star size={17} /></span>
              <div>
                <p className="text-xs font-bold text-ink">{t('store.visit')}</p>
                <p className="text-[10px] text-muted">{data.store.name}</p>
              </div>
            </Link>
          </div>
        </div>
      )}
    </AccountLayout>
  );
}

function MiniStat({ label, value, tone, to }: { label: string; value: number; tone: 'olive' | 'clay' | 'sand' | 'ink'; to: string }) {
  const tones = {
    olive: 'bg-olive/10 text-olive border-olive/20',
    clay: 'bg-clay/10 text-clay-dark border-clay/20',
    sand: 'bg-sand text-ink-soft border-line',
    ink: 'bg-ink text-cream border-ink',
  };
  return (
    <Link to={to} className={`flex items-center justify-between rounded-xl border px-4 py-3 transition hover:-translate-y-0.5 ${tones[tone]}`}>
      <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
      <span className="font-display text-xl font-semibold">{value}</span>
    </Link>
  );
}
