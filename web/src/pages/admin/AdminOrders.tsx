import { useEffect, useState } from 'react';
import { Search, ShoppingBag } from 'lucide-react';
import { api, type Order, type Pagination } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useToast } from '../../lib/toast';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert, EmptyState, Modal, Pagination as Pager, PageLoader } from '../../components/ui';
import { OrderStatusBadge, PaymentBadge } from '../../components/OrderCard';
import { ORDER_STATUSES } from '../../../../shared/constants';
import { usePageMeta } from '../../lib/seo';

interface AdminOrderRow {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  total: number;
  createdAt: string;
  itemTitle: string | null;
  buyerEmail: string;
  sellerEmail: string;
  deliveryCity: string;
}

export default function AdminOrdersPage() {
  const { t, formatPrice, formatDate } = useI18n();
  const { notify } = useToast();
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<Order | null>(null);
  const [nextStatus, setNextStatus] = useState('');
  const [error, setError] = useState<string | null>(null);
  usePageMeta({ title: t('admin.orders') });

  const load = () => {
    setLoading(true);
    api
      .get<{ orders: AdminOrderRow[]; pagination: Pagination }>('/admin/orders', { page, limit: 20, status: status || undefined, q: search || undefined })
      .then((data) => {
        setOrders(data.orders);
        setPagination(data.pagination);
      })
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, [page, status, search]);

  const open = async (order: AdminOrderRow) => {
    setError(null);
    setNextStatus(order.status);
    try {
      const data = await api.get<{ order: Order }>(`/orders/${order.id}`);
      setDetail(data.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  const updateStatus = async () => {
    if (!detail) return;
    setError(null);
    try {
      await api.patch(`/orders/${detail.id}/status`, { status: nextStatus });
      notify(t('common.saved'));
      setDetail(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  return (
    <AdminLayout title={t('admin.orders')} subtitle={t('admin.ordersSub')}>
      <div className="card mb-4 flex flex-wrap items-center gap-2 p-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(q);
          }}
          className="flex min-w-48 flex-1 gap-2"
        >
          <div className="relative flex-1">
            <Search size={14} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('admin.searchOrders')} className="input !py-2 ps-8 text-xs" />
          </div>
          <button type="submit" className="btn btn-outline btn-sm">{t('common.search')}</button>
        </form>
        <select className="input !w-auto !py-2 text-xs" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">{t('admin.allStatuses')}</option>
          {ORDER_STATUSES.map((option) => (
            <option key={option} value={option}>{t(`order.status.${option}` as 'order.status.pending')}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <PageLoader />
      ) : orders.length === 0 ? (
        <EmptyState icon={<ShoppingBag size={22} />} title={t('admin.noOrders')} />
      ) : (
        <div className="card overflow-hidden">
          <div className="table-wrap">
            <table className="table-souq">
              <thead>
                <tr>
                  <th>{t('admin.order')}</th>
                  <th className="hidden sm:table-cell">{t('admin.buyerSeller')}</th>
                  <th>{t('common.total')}</th>
                  <th>{t('admin.status')}</th>
                  <th className="hidden md:table-cell">{t('admin.date')}</th>
                  <th className="text-end">{t('common.view')}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <p className="text-xs font-semibold text-ink">{order.orderNumber}</p>
                      <p className="line-clamp-1 text-[10px] text-muted">{order.itemTitle}</p>
                    </td>
                    <td className="hidden sm:table-cell">
                      <p className="text-[10px] text-ink-soft">{order.buyerEmail}</p>
                      <p className="text-[10px] text-muted">{order.sellerEmail}</p>
                    </td>
                    <td className="whitespace-nowrap">
                      <p className="text-[11px] font-semibold text-ink">{formatPrice(order.total)}</p>
                      <p className="text-[10px] text-muted">{t(`payment.${order.paymentMethod}` as 'payment.cod')}</p>
                    </td>
                    <td>
                      <OrderStatusBadge status={order.status} />
                      <div className="mt-1"><PaymentBadge status={order.paymentStatus} /></div>
                    </td>
                    <td className="hidden text-[11px] text-muted md:table-cell">{formatDate(order.createdAt)}</td>
                    <td className="text-end">
                      <button type="button" onClick={() => open(order)} className="btn btn-cream btn-sm">{t('common.view')}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-line p-3">
            <Pager page={pagination.page} totalPages={pagination.totalPages} onChange={setPage} />
          </div>
        </div>
      )}

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.orderNumber ?? t('admin.order')} size="lg">
        {detail && (
          <div className="space-y-4">
            {error && <Alert tone="danger">{error}</Alert>}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-paper p-3 text-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">{t('order.buyer')}</p>
                <p className="mt-1 font-semibold text-ink">{detail.buyer.name}</p>
                <p className="text-muted">{detail.buyer.email}</p>
                <p className="text-muted">{detail.buyer.phone}</p>
              </div>
              <div className="rounded-xl border border-line bg-paper p-3 text-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">{t('order.seller')}</p>
                <p className="mt-1 font-semibold text-ink">{detail.seller.storeName ?? detail.seller.name}</p>
                <p className="text-muted">{detail.seller.email}</p>
                <p className="text-muted">{detail.seller.phone}</p>
              </div>
            </div>

            <div className="rounded-xl border border-line p-3 text-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">{t('order.delivery')}</p>
              <p className="mt-1 text-ink-soft">{detail.delivery.name} · {detail.delivery.phone}</p>
              <p className="text-muted">{detail.delivery.address}, {detail.delivery.city}</p>
              {detail.notes && <p className="mt-1 italic text-muted">« {detail.notes} »</p>}
            </div>

            <ul className="divide-y divide-line/60 rounded-xl border border-line">
              {detail.items.map((item) => (
                <li key={item.id} className="flex items-center gap-2 p-2.5">
                  <div className="h-9 w-9 overflow-hidden rounded bg-sand">{item.image && <img src={item.image} alt="" className="h-full w-full object-cover" />}</div>
                  <p className="min-w-0 flex-1 truncate text-xs text-ink-soft">{item.title} ×{item.quantity}</p>
                  <p className="text-xs font-semibold text-ink">{formatPrice(item.price * item.quantity)}</p>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink">{t('common.total')} : {formatPrice(detail.total)}</p>
                <p className="text-[10px] text-muted">{t(`payment.${detail.paymentMethod}` as 'payment.cod')} · {formatDate(detail.createdAt)}</p>
              </div>
              <div className="flex items-end gap-2">
                <div>
                  <label className="label" htmlFor="order-status">{t('admin.status')}</label>
                  <select id="order-status" className="input !py-2 text-xs" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                    {ORDER_STATUSES.map((option) => (
                      <option key={option} value={option}>{t(`order.status.${option}` as 'order.status.pending')}</option>
                    ))}
                  </select>
                </div>
                <button type="button" onClick={updateStatus} disabled={nextStatus === detail.status} className="btn btn-primary btn-sm">{t('common.save')}</button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
