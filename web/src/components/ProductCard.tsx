import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, MapPin, ShieldCheck, ShoppingBag } from 'lucide-react';
import clsx from 'clsx';
import { asset } from '../lib/asset';
import type { Product } from '../lib/api';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { useCart } from '../lib/cart';
import { ConditionBadge } from './ui';

export function ProductCard({ product, className, compact = false }: { product: Product; className?: string; compact?: boolean }) {
  const { formatPrice, formatRelative, t, localizedName } = useI18n();
  const { user } = useAuth();
  const { notify } = useToast();
  const { add, has } = useCart();
  const navigate = useNavigate();
  const [isFavorite, setFavorite] = useState(product.isFavorite);
  const [busy, setBusy] = useState(false);

  const image = product.primaryImage ?? product.images[0]?.url ?? asset('/media/products/p63.webp');

  const toggleFavorite = async (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!user) {
      notify(t('product.loginToFavorite'), 'info');
      navigate('/login?next=' + encodeURIComponent(`/product/${product.slug}`));
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      if (isFavorite) {
        await api.delete(`/favorites/${product.id}`);
        setFavorite(false);
      } else {
        await api.post('/favorites', { productId: product.id });
        setFavorite(true);
      }
    } catch {
      notify(t('common.error'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const addToCart = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    add(product.id);
    notify(has(product.id) ? t('cart.inCart') : t('cart.added'), 'success');
  };

  return (
    <Link
      to={`/product/${product.slug}`}
      className={clsx(
        'group card relative flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-lift',
        className,
      )}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-sand">
        <img
          src={image}
          alt={product.title}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.045]"
        />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2.5">
          <div className="flex flex-col items-start gap-1">
            <ConditionBadge condition={product.condition} className="shadow-sm" />
            {product.isFeatured && <span className="badge badge-ink shadow-sm">★ {t('common.featured')}</span>}
          </div>
          <button
            type="button"
            onClick={toggleFavorite}
            aria-label={isFavorite ? t('product.favorited') : t('product.favorite')}
            aria-pressed={isFavorite}
            className={clsx(
              'grid h-8 w-8 place-items-center rounded-full backdrop-blur transition',
              isFavorite ? 'bg-clay text-cream' : 'bg-cream/85 text-ink-soft hover:bg-cream hover:text-clay',
            )}
          >
            <Heart size={15} className={isFavorite ? 'fill-current' : ''} />
          </button>
        </div>
        {product.status === 'active' && (
          <button
            type="button"
            onClick={addToCart}
            aria-label={t('cart.add')}
            title={t('cart.add')}
            className="absolute bottom-2.5 end-2.5 grid h-9 w-9 place-items-center rounded-full bg-ink/85 text-cream shadow-lift backdrop-blur transition hover:bg-clay"
          >
            <ShoppingBag size={16} />
          </button>
        )}
        {product.status !== 'active' && (
          <div className="absolute inset-0 grid place-items-center bg-ink/45 backdrop-blur-[1px]">
            <span className="rounded-full bg-cream px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-ink">
              {t(`seller.status.${product.status === 'removed' ? 'sold' : product.status}` as 'seller.status.sold')}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <div className="mb-1 flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
          <span className="truncate">{localizedName(product.category.name)}</span>
          {product.isNegotiable && <span className="shrink-0 text-olive">{t('product.negotiable')}</span>}
        </div>
        <h3 className="line-clamp-2 font-display text-[0.98rem] font-semibold leading-snug text-ink sm:text-base">{product.title}</h3>
        {!compact && (
          <p className="mt-1 line-clamp-1 text-xs text-muted">
            {[product.brand, product.city].filter(Boolean).join(' · ')}
          </p>
        )}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div>
            <p className="font-display text-lg font-semibold leading-none text-ink">{formatPrice(product.price)}</p>
            <p className="mt-1 text-[10px] text-muted">{formatRelative(product.publishedAt ?? product.createdAt)}</p>
          </div>
          {product.seller.storeSlug && (
            <span className="flex max-w-[45%] items-center gap-1 text-[10px] font-medium text-muted" title={product.seller.storeName ?? ''}>
              {product.seller.verified && <ShieldCheck size={11} className="shrink-0 text-olive" />}
              <span className="truncate">{product.seller.storeName}</span>
            </span>
          )}
        </div>
        {!compact && (
          <div className="mt-2 flex items-center gap-1 text-[10px] text-muted">
            <MapPin size={11} />
            <span className="truncate">
              {product.city}, {product.wilaya}
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}

export function ProductRow({ product }: { product: Product }) {
  const { formatPrice, formatRelative, t, localizedName } = useI18n();
  const image = product.primaryImage ?? product.images[0]?.url;
  return (
    <Link to={`/product/${product.slug}`} className="card group flex gap-4 overflow-hidden p-3 transition hover:shadow-lift sm:p-4">
      <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-sand sm:h-32 sm:w-40">
        {image && <img src={image} alt={product.title} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-muted">
          <span>{localizedName(product.category.name)}</span>
          <span className="text-line">•</span>
          <ConditionBadge condition={product.condition} />
        </div>
        <h3 className="mt-1 line-clamp-2 font-display text-base font-semibold text-ink">{product.title}</h3>
        <p className="mt-1 line-clamp-2 text-xs text-muted">{product.description}</p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <p className="font-display text-lg font-semibold text-ink">{formatPrice(product.price)}</p>
          <p className="flex items-center gap-1 text-[11px] text-muted">
            <MapPin size={12} /> {product.city} · {formatRelative(product.publishedAt)}
          </p>
        </div>
      </div>
    </Link>
  );
}
