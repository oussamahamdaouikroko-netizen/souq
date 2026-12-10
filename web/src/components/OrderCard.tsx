import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Loader2, MapPin, PackageCheck, Star, Truck, XCircle } from 'lucide-react';
import clsx from 'clsx';
import type { Order } from '../lib/api';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useToast } from '../lib/toast';
import type { TranslationKey } from '../lib/translations';
import { Alert, Modal, Stars } from './ui';

const statusTone: Record<string, string> = {
  pending: 'badge-clay',
  confirmed: 'badge-olive',
  shipped: 'badge-ink',
  completed: 'badge-olive',
  cancelled: 'badge-sand',
  refunded: 'badge-sand',
};

export function OrderStatusBadge({ status }: { status: string }) {
  const { t } = useI18n();
  return <span className={clsx('badge', statusTone[status] ?? 'badge-sand')}>{t(`order.status.${status}` as TranslationKey)}</span>;
}

export function PaymentBadge({ status }: { status: string }) {
  const { t } = useI18n();
  return <span className={clsx('badge', status === 'paid' ? 'badge-olive' : status === 'refunded' ? 'badge-sand' : 'badge-sand')}>{t(`order.payment.${status}` as TranslationKey)}</span>;
}

export function OrderCard({
  order,
  role,
  reviewable = false,
  onChanged,
  onReview,
}: {
  order: Order;
  role: 'buyer' | 'seller';
  reviewable?: boolean;
  onChanged?: () => void;
  onReview?: (order: Order) => void;
}) {
  const { t, formatPrice, formatDate } = useI18n();
  const { notify } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const updateStatus = async (status: string) => {
    setBusy(status);
    try {
      await api.patch(`/orders/${order.id}/status`, { status });
      notify(t('common.saved'));
      setConfirmCancel(false);
      onChanged?.();
    } catch (error) {
      notify(error instanceof Error ? error.message : t('common.error'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const actions: { status: string; label: string; icon?: React.ReactNode; primary?: boolean; danger?: boolean }[] = [];
  if (role === 'seller') {
    if (order.status === 'pending') actions.push({ status: 'confirmed', label: t('seller.confirmOrder'), icon: <CheckCircle2 size={14} />, primary: true });
    if (order.status === 'confirmed') actions.push({ status: 'shipped', label: t('seller.shipOrder'), icon: <Truck size={14} />, primary: true });
    if (order.status === 'shipped') actions.push({ status: 'completed', label: t('seller.completeOrder'), icon: <PackageCheck size={14} />, primary: true });
    if (order.status === 'pending' || order.status === 'confirmed') actions.push({ status: 'cancelled', label: t('seller.cancelOrder'), danger: true });
  } else {
    if (order.status === 'pending') actions.push({ status: 'cancelled', label: t('seller.cancelOrder'), danger: true });
    if (order.status === 'shipped') actions.push({ status: 'completed', label: t('seller.completeOrder'), icon: <PackageCheck size={14} />, primary: true });
  }

  return (
    <article className="card overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-paper/60 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-ink">
            {t('account.orderNumber', { n: order.orderNumber })}
          </p>
          <OrderStatusBadge status={order.status} />
          <PaymentBadge status={order.paymentStatus} />
        </div>
        <p className="text-[11px] text-muted">{formatDate(order.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
      </header>

      <div className="divide-y divide-line/60">
        {order.items.map((item) => (
          <div key={item.id} className="flex gap-3 p-4">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-sand">
              {item.image && <img src={item.image} alt="" loading="lazy" className="h-full w-full object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              {item.slug ? (
                <Link to={`/product/${item.slug}`} className="line-clamp-2 text-sm font-semibold text-ink hover:text-clay">
                  {item.title}
                </Link>
              ) : (
                <p className="line-clamp-2 text-sm font-semibold text-ink">{item.title}</p>
              )}
              <p className="mt-1 text-xs text-muted">
                {formatPrice(item.price)} · ×{item.quantity}
              </p>
            </div>
            <p className="shrink-0 self-center text-sm font-semibold text-ink">{formatPrice(item.price * item.quantity)}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 border-t border-line bg-paper/40 px-4 py-3 text-xs sm:grid-cols-2">
        <div className="space-y-1 text-muted">
          <p className="flex items-center gap-1.5">
            <MapPin size={12} /> {order.delivery.city} · {order.delivery.address}
          </p>
          <p>
            {role === 'buyer' ? t('order.seller') : t('order.buyer')} : <span className="font-semibold text-ink-soft">{role === 'buyer' ? order.seller.storeName ?? order.seller.name : order.delivery.name}</span>
          </p>
          <p>{t('product.paymentMethod')} : {t(`payment.${order.paymentMethod}` as 'payment.cod')}</p>
        </div>
        <div className="sm:text-end">
          <p className="text-sm font-semibold text-ink">
            {t('common.total')} : {formatPrice(order.total)}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5 sm:justify-end">
            {actions.map((action) => (
              <button
                key={action.status}
                type="button"
                disabled={busy !== null}
                onClick={() => (action.status === 'cancelled' ? setConfirmCancel(true) : updateStatus(action.status))}
                className={clsx('btn btn-sm', action.primary ? 'btn-primary' : action.danger ? 'btn-outline !text-clay' : 'btn-outline')}
              >
                {busy === action.status ? <Loader2 size={13} className="animate-spin" /> : action.icon}
                {action.label}
              </button>
            ))}
            {role === 'buyer' && order.status === 'completed' && reviewable && onReview && (
              <button type="button" onClick={() => onReview(order)} className="btn btn-outline btn-sm">
                <Star size={13} /> {t('account.leaveReview')}
              </button>
            )}
          </div>
        </div>
      </div>

      <Modal
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title={t('order.confirmCancel')}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmCancel(false)}>
              {t('common.back')}
            </button>
            <button type="button" className="btn btn-danger btn-sm" disabled={busy !== null} onClick={() => updateStatus('cancelled')}>
              <XCircle size={14} /> {t('common.confirm')}
            </button>
          </>
        }
      >
        <Alert tone="warning">{order.orderNumber} · {formatPrice(order.total)}</Alert>
      </Modal>
    </article>
  );
}

export function ReviewModal({ order, open, onClose, onDone }: { order: Order | null; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const { notify } = useToast();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!order) return;
    setBusy(true);
    setError(null);
    try {
      await api.post('/reviews', { orderId: order.id, rating, comment });
      notify(t('order.reviewSubmitted'));
      setComment('');
      setRating(5);
      onDone();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('order.reviewTitle')}>
      {order && (
        <form onSubmit={submit} className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          <div className="flex gap-3 rounded-xl border border-line bg-paper p-3">
            {order.items[0]?.image && <img src={order.items[0].image} alt="" className="h-14 w-14 rounded-lg object-cover" />}
            <div className="min-w-0">
              <p className="line-clamp-2 text-sm font-semibold text-ink">{order.items[0]?.title}</p>
              <p className="text-xs text-muted">{order.orderNumber}</p>
            </div>
          </div>
          <div>
            <p className="label">{t('order.rating')}</p>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((value) => (
                <button key={value} type="button" onClick={() => setRating(value)} aria-label={`${value}/5`} className="p-0.5">
                  <Star size={26} className={value <= rating ? 'fill-gold text-gold' : 'text-line'} />
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="review-comment">{t('order.comment')}</label>
            <textarea id="review-comment" required minLength={3} rows={4} className="input resize-none" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} />
          </div>
          <button type="submit" disabled={busy} className="btn btn-primary btn-block">
            {busy ? t('common.sending') : t('common.send')}
          </button>
        </form>
      )}
    </Modal>
  );
}
