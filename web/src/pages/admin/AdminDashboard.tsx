import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Mail, Package, ShieldAlert, ShoppingBag, Star, TrendingUp, Users, Wallet } from 'lucide-react';
import { api } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { AdminLayout } from '../../components/AdminLayout';
import { EmptyState, PageLoader, StatCard } from '../../components/ui';
import { OrderStatusBadge } from '../../components/OrderCard';
import { usePageMeta } from '../../lib/seo';

interface Overview {
  totals: {
    users: number;
    sellers: number;
    suspended: number;
    products: number;
    activeProducts: number;
    productsToday: number;
    orders: number;
    gmv: number;
    pendingOrders: number;
    openReports: number;
    reviews: number;
    messages: number;
    usersToday: number;
  };
  latestUsers: { id: string; email: string; name: string | null; role: string; status: string; isSeller: boolean; createdAt: string }[];
  latestOrders: { id: string; orderNumber: string; status: string; total: number; title: string | null; createdAt: string }[];
  openReports: { id: string; reason: string; status: string; title: string | null; slug: string | null; createdAt: string }[];
}

export default function AdminDashboardPage() {
  const { t, formatPrice, formatDate } = useI18n();
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  usePageMeta({ title: t('admin.dashboard') });

  useEffect(() => {
    api
      .get<Overview>('/admin/overview')
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminLayout title={t('admin.dashboard')} subtitle={t('admin.dashboardSub')}>
      {loading ? (
        <PageLoader />
      ) : !data ? (
        <EmptyState icon={<ShieldAlert size={22} />} title={t('error.title')} description={t('error.body')} />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label={t('admin.users')} value={data.totals.users} icon={<Users size={16} />} hint={`+${data.totals.usersToday} ${t('admin.today')}`} />
            <StatCard label={t('seller.listings')} value={data.totals.products} icon={<Package size={16} />} hint={`${data.totals.activeProducts} ${t('seller.status.active').toLowerCase()}`} />
            <StatCard label={t('admin.gmv')} value={formatPrice(data.totals.gmv)} icon={<Wallet size={16} />} hint={`${data.totals.orders} ${t('admin.orders').toLowerCase()}`} />
            <StatCard label={t('admin.reports')} value={data.totals.openReports} icon={<AlertTriangle size={16} />} tone={data.totals.openReports ? 'clay' : 'cream'} hint={`${data.totals.suspended} ${t('admin.suspended').toLowerCase()}`} />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MiniCard icon={<ShoppingBag size={15} />} label={t('admin.pendingOrders')} value={data.totals.pendingOrders} to="/admin/orders?status=pending" />
            <MiniCard icon={<Star size={15} />} label={t('admin.reviewsPublished')} value={data.totals.reviews} to="/admin/reviews" />
            <MiniCard icon={<Mail size={15} />} label={t('admin.messagesCount')} value={data.totals.messages} to="/admin/messages" />
            <MiniCard icon={<TrendingUp size={15} />} label={t('admin.listingsToday')} value={data.totals.productsToday} to="/admin/listings" />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg text-ink">{t('admin.latestUsers')}</h2>
                <Link to="/admin/users" className="text-[11px] font-semibold text-clay hover:underline">{t('common.seeAll')}</Link>
              </div>
              <ul className="mt-3 divide-y divide-line/60">
                {data.latestUsers.map((user) => (
                  <li key={user.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">{user.name ?? user.email}</p>
                      <p className="truncate text-[10px] text-muted">{user.email}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {user.role === 'admin' && <span className="badge badge-ink">Admin</span>}
                      {user.isSeller && <span className="badge badge-sand">{t('admin.seller')}</span>}
                      <span className={`badge ${user.status === 'active' ? 'badge-olive' : 'badge-clay'}`}>{t(`admin.status.${user.status}` as 'admin.status.active')}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg text-ink">{t('admin.latestOrders')}</h2>
                <Link to="/admin/orders" className="text-[11px] font-semibold text-clay hover:underline">{t('common.seeAll')}</Link>
              </div>
              <ul className="mt-3 divide-y divide-line/60">
                {data.latestOrders.map((order) => (
                  <li key={order.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink">{order.orderNumber}</p>
                      <p className="truncate text-[10px] text-muted">{order.title} · {formatDate(order.createdAt)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <OrderStatusBadge status={order.status} />
                      <span className="text-[11px] font-semibold text-ink">{formatPrice(order.total)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-lg text-ink">
                <ShieldAlert size={17} className="text-clay" /> {t('admin.openReports')}
              </h2>
              <Link to="/admin/reports" className="text-[11px] font-semibold text-clay hover:underline">{t('admin.moderation')}</Link>
            </div>
            {data.openReports.length === 0 ? (
              <p className="mt-3 text-sm text-muted">{t('admin.noReports')}</p>
            ) : (
              <ul className="mt-3 divide-y divide-line/60">
                {data.openReports.map((report) => (
                  <li key={report.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink">{report.title ?? 'Listing'}</p>
                      <p className="text-[10px] text-muted">{report.reason} · {formatDate(report.createdAt)}</p>
                    </div>
                    <Link to="/admin/reports" className="flex items-center gap-1 text-[11px] font-semibold text-clay hover:underline">
                      {t('admin.reviewAction')} <ArrowRight size={12} className="rtl:rotate-180" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

function MiniCard({ icon, label, value, to }: { icon: React.ReactNode; label: string; value: number; to: string }) {
  return (
    <Link to={to} className="card flex items-center gap-3 p-3.5 transition hover:border-clay/40">
      <span className="grid h-8 w-8 place-items-center rounded-full bg-sand text-clay">{icon}</span>
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</p>
        <p className="font-display text-lg font-semibold text-ink">{value}</p>
      </div>
    </Link>
  );
}
