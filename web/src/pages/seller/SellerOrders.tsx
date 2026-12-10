import { useEffect, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { api, type Order, type Pagination } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { AccountLayout } from '../../components/AccountLayout';
import { EmptyState, PageLoader, Pagination as Pager, Tabs } from '../../components/ui';
import { OrderCard } from '../../components/OrderCard';
import { usePageMeta } from '../../lib/seo';
import type { TranslationKey } from '../../lib/translations';

const TABS: { key: string; label: TranslationKey }[] = [
  { key: '', label: 'seller.tabAll' },
  { key: 'pending', label: 'order.status.pending' },
  { key: 'confirmed', label: 'order.status.confirmed' },
  { key: 'shipped', label: 'order.status.shipped' },
  { key: 'completed', label: 'order.status.completed' },
  { key: 'cancelled', label: 'order.status.cancelled' },
];

export default function SellerOrdersPage() {
  const { t } = useI18n();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [orders, setOrders] = useState<Order[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  usePageMeta({ title: t('seller.orders') });

  const load = () => {
    setLoading(true);
    api
      .get<{ orders: Order[]; pagination: Pagination }>('/orders', { side: 'seller', status: status || undefined, page, limit: 10 })
      .then((data) => {
        setOrders(data.orders);
        setPagination(data.pagination);
      })
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, [status, page]);

  return (
    <AccountLayout area="seller" title={t('seller.orders')} subtitle={t('seller.ordersSub')}>
      <div className="mb-4 overflow-x-auto">
        <Tabs
          tabs={TABS.map((tab) => ({ key: tab.key, label: t(tab.label) }))}
          active={status}
          onChange={(next) => {
            setStatus(next);
            setPage(1);
          }}
        />
      </div>
      {loading ? (
        <PageLoader />
      ) : orders.length === 0 ? (
        <EmptyState icon={<ShoppingBag size={22} />} title={t('order.emptySeller')} />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} role="seller" onChanged={load} />
          ))}
          <Pager page={pagination.page} totalPages={pagination.totalPages} onChange={setPage} />
        </div>
      )}
    </AccountLayout>
  );
}
