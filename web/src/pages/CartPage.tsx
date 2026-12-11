import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, ShieldCheck, ShoppingBag, Trash2, Truck } from 'lucide-react';
import { api, type Product } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { useI18n } from '../lib/i18n';
import { useToast } from '../lib/toast';
import { usePageMeta } from '../lib/seo';
import { Alert, EmptyState, PageLoader } from '../components/ui';
import { PAYMENT_METHODS, WILAYAS } from '../../../shared/constants';

interface Line {
  product: Product;
}

export default function CartPage() {
  const { t, formatPrice } = useI18n();
  const { user, refresh } = useAuth();
  const { items, remove, clear } = useCart();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [lines, setLines] = useState<Line[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    deliveryName: user?.fullName ?? '',
    deliveryPhone: user?.profile?.phone ?? '',
    deliveryAddress: user?.profile?.address ?? '',
    deliveryCity: user?.profile?.city ?? '',
    paymentMethod: 'cod',
    notes: '',
  });
  usePageMeta({ title: t('cart.title') });

  useEffect(() => {
    let cancelled = false;
    if (items.length === 0) {
      setLines([]);
      setMissing([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const ids = items.map((line) => line.productId);
    Promise.all(
      ids.map((productId) =>
        api
          .get<{ product: Product }>(`/products/${productId}`)
          .then((data) => ({ productId, product: data.product, ok: true as const }))
          .catch(() => ({ productId, product: null, ok: false as const })),
      ),
    )
      .then((results) => {
        if (cancelled) return;
        const found = results
          .filter((result): result is { productId: string; product: Product; ok: true } => result.ok)
          .map((result) => ({ product: result.product }));
        const unavailable = results.filter((result) => !result.ok).map((result) => result.productId);
        setLines(found);
        setMissing(unavailable);
        // A listing that disappeared must not stay stuck in the cart.
        unavailable.forEach((productId) => remove(productId));
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [items, remove]);

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      deliveryName: prev.deliveryName || user?.fullName || '',
      deliveryPhone: prev.deliveryPhone || user?.profile?.phone || '',
      deliveryAddress: prev.deliveryAddress || user?.profile?.address || '',
      deliveryCity: prev.deliveryCity || user?.profile?.city || '',
    }));
  }, [user]);

  const subtotal = useMemo(() => lines.reduce((sum, line) => sum + line.product.price, 0), [lines]);

  const checkout = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) {
      navigate('/login?next=/cart');
      return;
    }
    if (!lines.length) return;
    setBusy(true);
    setError(null);
    const succeeded: string[] = [];
    const failures: string[] = [];
    for (const line of lines) {
      try {
        await api.post('/orders', {
          productId: line.product.id,
          quantity: 1,
          ...form,
          notes: form.notes || undefined,
        });
        succeeded.push(line.product.id);
      } catch (err) {
        failures.push(`${line.product.title} — ${err instanceof Error ? err.message : t('common.error')}`);
      }
    }
    succeeded.forEach((id) => remove(id));
    setBusy(false);
    if (failures.length) {
      setError(failures.join(' · '));
      notify(t('cart.partial'), 'error');
      return;
    }
    notify(t('cart.orderPlaced'));
    refresh();
    navigate('/account/purchases');
  };

  if (loading) return <PageLoader />;

  return (
    <div className="container-page py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-display text-2xl text-ink sm:text-3xl">{t('cart.title')}</h1>
          <p className="mt-1 text-sm text-muted">{t('cart.subtitle')}</p>
        </div>
        {lines.length > 0 && (
          <button type="button" onClick={clear} className="btn btn-ghost btn-sm text-clay">
            <Trash2 size={14} /> {t('cart.clear')}
          </button>
        )}
      </div>

      {missing.length > 0 && (
        <Alert tone="info" className="mb-4">
          {t('cart.unavailable')}
        </Alert>
      )}

      {lines.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag size={22} />}
          title={t('cart.empty')}
          description={t('cart.emptyBody')}
          action={
            <Link to="/products" className="btn btn-primary">
              {t('nav.products')}
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-3">
            {lines.map((line) => (
              <div key={line.product.id} className="card flex gap-3 p-3 sm:gap-4 sm:p-4">
                <Link to={`/product/${line.product.slug}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-sand sm:h-28 sm:w-32">
                  {line.product.primaryImage ? (
                    <img src={line.product.primaryImage} alt={line.product.title} className="h-full w-full object-cover" />
                  ) : null}
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <Link to={`/product/${line.product.slug}`} className="line-clamp-2 font-display text-sm font-semibold text-ink hover:text-clay sm:text-base">
                      {line.product.title}
                    </Link>
                    <button type="button" onClick={() => remove(line.product.id)} aria-label={t('cart.remove')} className="rounded-full p-1.5 text-muted hover:bg-sand hover:text-clay">
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {line.product.seller.storeName ?? line.product.seller.name} · {line.product.city}
                  </p>
                  <div className="mt-auto flex items-end justify-between gap-2 pt-2">
                    <p className="font-display text-lg font-semibold text-ink">{formatPrice(line.product.price)}</p>
                    <span className="rounded-full bg-sand px-2 py-0.5 text-[10px] font-semibold text-ink-soft">{t('cart.unique')}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={checkout} className="card h-fit space-y-4 p-5">
            <h2 className="font-display text-lg text-ink">{t('cart.checkout')}</h2>
            {!user && <Alert tone="info">{t('cart.loginToCheckout')}</Alert>}
            {error && <Alert tone="danger">{error}</Alert>}
            <div className="grid gap-3">
              <div>
                <label className="label" htmlFor="cart-name">{t('product.deliveryName')}</label>
                <input id="cart-name" className="input" required value={form.deliveryName} onChange={(e) => setForm({ ...form, deliveryName: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="cart-phone">{t('product.deliveryPhone')}</label>
                <input id="cart-phone" className="input" required value={form.deliveryPhone} onChange={(e) => setForm({ ...form, deliveryPhone: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="cart-address">{t('product.deliveryAddress')}</label>
                <input id="cart-address" className="input" required value={form.deliveryAddress} onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="cart-city">{t('product.deliveryCity')}</label>
                <select id="cart-city" className="input" required value={form.deliveryCity} onChange={(e) => setForm({ ...form, deliveryCity: e.target.value })}>
                  <option value="">—</option>
                  {WILAYAS.map((wilaya) => (
                    <option key={wilaya.code} value={wilaya.name}>{wilaya.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="cart-payment">{t('product.paymentMethod')}</label>
                <select id="cart-payment" className="input" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>{t(`payment.${method}` as 'payment.cod')}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-line pt-3 text-sm">
              <span className="text-muted">{t('cart.subtotal')}</span>
              <strong className="font-display text-lg text-ink">{formatPrice(subtotal)}</strong>
            </div>
            <button type="submit" disabled={busy || lines.length === 0} className="btn btn-primary btn-block">
              {busy ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />}
              {user ? t('cart.placeOrder') : t('nav.login')}
            </button>
            <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-muted">
              <Truck size={12} className="mt-0.5 shrink-0" /> {t('cart.checkoutHint')}
            </p>
          </form>
        </div>
      )}
    </div>
  );
}
