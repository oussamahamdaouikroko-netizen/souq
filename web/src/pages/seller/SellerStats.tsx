import { useEffect, useState } from 'react';
import { BarChart3, MessageCircle, TrendingUp, Wallet } from 'lucide-react';
import { api } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { AccountLayout } from '../../components/AccountLayout';
import { EmptyState, PageLoader, StatCard } from '../../components/ui';
import { ConditionBadge } from '../../components/ui';
import { usePageMeta } from '../../lib/seo';

interface Stats {
  dailyViews: { day: string; total: number }[];
  monthlySales: { month: string; orders: number; revenue: number }[];
  conditions: { condition: string; total: number }[];
  categories: { category: string; total: number }[];
  enquiries: number;
}

export default function SellerStatsPage() {
  const { t, formatPrice, locale } = useI18n();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  usePageMeta({ title: t('seller.stats') });

  useEffect(() => {
    api
      .get<Stats>('/seller/stats')
      .then(setStats)
      .catch(() => setStats(null))
      .finally(() => setLoading(false));
  }, []);

  const totalViews = stats?.dailyViews.reduce((sum, day) => sum + day.total, 0) ?? 0;
  const totalRevenue = stats?.monthlySales.reduce((sum, month) => sum + month.revenue, 0) ?? 0;
  const totalOrders = stats?.monthlySales.reduce((sum, month) => sum + month.orders, 0) ?? 0;
  const maxViews = Math.max(1, ...(stats?.dailyViews.map((day) => day.total) ?? [1]));
  const categoryTotal = stats?.categories.reduce((sum, row) => sum + row.total, 0) || 1;

  const dayLabel = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString(locale === 'ar' ? 'ar-DZ' : locale === 'en' ? 'en-GB' : 'fr-FR', { day: '2-digit', month: '2-digit' });

  return (
    <AccountLayout area="seller" title={t('seller.stats')} subtitle={t('seller.statsSub')}>
      {loading ? (
        <PageLoader />
      ) : !stats ? (
        <EmptyState title={t('error.title')} description={t('error.body')} />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label={t('seller.views14')} value={totalViews} icon={<BarChart3 size={16} />} />
            <StatCard label={t('seller.orders6m')} value={totalOrders} icon={<TrendingUp size={16} />} />
            <StatCard label={t('seller.revenue6m')} value={formatPrice(totalRevenue)} icon={<Wallet size={16} />} />
            <StatCard label={t('seller.enquiries')} value={stats.enquiries} icon={<MessageCircle size={16} />} />
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg text-ink">{t('seller.viewsChart')}</h2>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">{t('seller.last14')}</span>
            </div>
            <div className="mt-5 flex h-44 items-end gap-1.5">
              {stats.dailyViews.map((day) => (
                <div key={day.day} className="group relative flex flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="absolute -top-6 hidden rounded bg-ink px-1.5 py-0.5 text-[9px] font-semibold text-cream group-hover:block">{day.total}</span>
                  <div
                    className="w-full rounded-t-md bg-gradient-to-t from-clay/70 to-clay transition group-hover:from-ink group-hover:to-ink"
                    style={{ height: `${Math.max(3, (day.total / maxViews) * 100)}%` }}
                  />
                  <span className="rotate-0 text-[8px] text-muted">{dayLabel(day.day).split('/')[0]}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="card overflow-hidden">
              <h2 className="border-b border-line px-5 py-3 font-display text-lg text-ink">{t('seller.monthlySales')}</h2>
              {stats.monthlySales.length === 0 ? (
                <p className="p-5 text-sm text-muted">{t('order.emptySeller')}</p>
              ) : (
                <table className="table-souq">
                  <thead>
                    <tr>
                      <th>Mois</th>
                      <th>{t('seller.orders')}</th>
                      <th className="text-end">{t('seller.revenue')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...stats.monthlySales].reverse().map((row) => (
                      <tr key={row.month}>
                        <td className="font-medium">
                          {new Date(`${row.month}-01T00:00:00`).toLocaleDateString(locale === 'ar' ? 'ar-DZ' : 'fr-FR', { month: 'long', year: 'numeric' })}
                        </td>
                        <td>{row.orders}</td>
                        <td className="text-end font-semibold text-ink">{formatPrice(row.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="space-y-5">
              <div className="card p-5">
                <h2 className="font-display text-lg text-ink">{t('seller.byCategory')}</h2>
                <ul className="mt-3 space-y-2.5">
                  {stats.categories.map((row) => (
                    <li key={row.category}>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-ink-soft">{row.category}</span>
                        <span className="text-muted">{row.total}</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sand">
                        <div className="h-full rounded-full bg-clay" style={{ width: `${(row.total / categoryTotal) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="card p-5">
                <h2 className="font-display text-lg text-ink">{t('seller.byCondition')}</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {stats.conditions.map((row) => (
                    <span key={row.condition} className="flex items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1 text-[11px]">
                      <ConditionBadge condition={row.condition} />
                      <span className="font-semibold text-ink">{row.total}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AccountLayout>
  );
}
