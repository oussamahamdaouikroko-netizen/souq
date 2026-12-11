import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BadgeCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Eye,
  Flag,
  Heart,
  Loader2,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  X,
  ZoomIn,
} from 'lucide-react';
import clsx from 'clsx';
import { api, ApiError, type Product, type Review } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { asset } from '../lib/asset';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { useToast } from '../lib/toast';
import { usePageMeta } from '../lib/seo';
import { Alert, Avatar, Breadcrumbs, ConditionBadge, EmptyState, FieldError, Modal, PageLoader, Stars } from '../components/ui';
import { ProductCard } from '../components/ProductCard';
import { CONDITION_LABELS, PAYMENT_METHODS, REPORT_REASONS, type Condition } from '../../../shared/constants';

export default function ProductDetailPage() {
  const { slug = '' } = useParams();
  const { t, formatPrice, formatDate, formatRelative, localizedName, locale } = useI18n();
  const { user, refresh } = useAuth();
  const { notify } = useToast();
  const { add, has } = useCart();
  const navigate = useNavigate();

  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [similar, setSimilar] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [favorite, setFavorite] = useState(false);
  const [favBusy, setFavBusy] = useState(false);

  const [messageOpen, setMessageOpen] = useState(false);
  const [messageBody, setMessageBody] = useState('');
  const [messageBusy, setMessageBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>('misleading');
  const [reportDetails, setReportDetails] = useState('');
  const [orderOpen, setOrderOpen] = useState(false);
  const [orderDone, setOrderDone] = useState(false);
  const [orderBusy, setOrderBusy] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [orderForm, setOrderForm] = useState({
    deliveryName: user?.fullName ?? '',
    deliveryPhone: user?.profile?.phone ?? '',
    deliveryAddress: user?.profile?.address ?? '',
    deliveryCity: user?.profile?.city ?? '',
    paymentMethod: 'cod',
    notes: '',
  });

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setActiveImage(0);
    api
      .get<{ product: Product }>(`/products/${slug}`)
      .then(async (data) => {
        if (cancelled) return;
        setProduct(data.product);
        setFavorite(data.product.isFavorite);
        setOrderForm((prev) => ({
          ...prev,
          deliveryName: prev.deliveryName || user?.fullName || '',
          deliveryPhone: prev.deliveryPhone || user?.profile?.phone || '',
          deliveryAddress: prev.deliveryAddress || user?.profile?.address || '',
          deliveryCity: prev.deliveryCity || user?.profile?.city || data.product.wilaya,
        }));
        const [reviewData, similarData] = await Promise.all([
          api.get<{ reviews: Review[] }>(`/products/${slug}/reviews`).catch(() => ({ reviews: [] })),
          api.get<{ products: Product[] }>(`/products/${slug}/similar`).catch(() => ({ products: [] })),
        ]);
        if (cancelled) return;
        setReviews(reviewData.reviews);
        setSimilar(similarData.products);
      })
      .catch((err) => !cancelled && setError(err instanceof ApiError && err.status === 404 ? '404' : t('error.body')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  usePageMeta({
    title: product?.title,
    description: product?.description?.slice(0, 160),
    image: product?.primaryImage ?? undefined,
    type: 'product',
    jsonLd: product
      ? {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.title,
          description: product.description,
          image: product.images.map((img) => img.url),
          brand: product.brand ? { '@type': 'Brand', name: product.brand } : undefined,
          itemCondition:
            product.condition === 'new'
              ? 'https://schema.org/NewCondition'
              : product.condition === 'for_parts'
                ? 'https://schema.org/DamagedCondition'
                : 'https://schema.org/UsedCondition',
          offers: {
            '@type': 'Offer',
            priceCurrency: 'DZD',
            price: product.price,
            availability: product.status === 'active' ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut',
            itemCondition: 'https://schema.org/UsedCondition',
          },
        }
      : undefined,
  });

  const toggleFavorite = async () => {
    if (!user) {
      notify(t('product.loginToFavorite'), 'info');
      navigate(`/login?next=/product/${slug}`);
      return;
    }
    if (!product || favBusy) return;
    setFavBusy(true);
    try {
      if (favorite) {
        await api.delete(`/favorites/${product.id}`);
        setFavorite(false);
        notify(t('product.favorited'));
      } else {
        await api.post('/favorites', { productId: product.id });
        setFavorite(true);
        notify(t('product.favorite'));
      }
      refresh();
    } catch {
      notify(t('common.error'), 'error');
    } finally {
      setFavBusy(false);
    }
  };

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!product || !messageBody.trim()) return;
    if (!user) {
      navigate(`/login?next=/product/${slug}`);
      return;
    }
    setMessageBusy(true);
    try {
      const res = await api.post<{ conversationId: string }>('/conversations', { productId: product.id, body: messageBody.trim() });
      setMessageOpen(false);
      setMessageBody('');
      notify(t('product.messageSent'));
      refresh();
      navigate(`/account/messages?c=${res.conversationId}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : t('common.error'), 'error');
    } finally {
      setMessageBusy(false);
    }
  };

  const submitReport = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!product) return;
    try {
      await api.post('/reports', { productId: product.id, reason: reportReason, details: reportDetails || undefined });
      setReportOpen(false);
      setReportDetails('');
      notify(t('product.reportSent'));
    } catch (err) {
      notify(err instanceof Error ? err.message : t('common.error'), 'error');
    }
  };

  const submitOrder = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!product) return;
    if (!user) {
      navigate(`/login?next=/product/${slug}`);
      return;
    }
    setOrderBusy(true);
    setOrderError(null);
    try {
      await api.post('/orders', {
        productId: product.id,
        quantity: 1,
        ...orderForm,
        notes: orderForm.notes || undefined,
      });
      setOrderDone(true);
      setProduct({ ...product, status: 'sold' });
      refresh();
      notify(t('product.orderPlaced'));
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setOrderBusy(false);
    }
  };

  const addToCart = () => {
    if (!product) return;
    add(product.id);
    notify(has(product.id) ? t('cart.inCart') : t('cart.added'), 'success');
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      notify(t('common.linkCopied'));
    } catch {
      notify(t('common.error'), 'error');
    }
  };

  if (loading) return <PageLoader />;
  if (error === '404' || !product) {
    return (
      <div className="container-page py-16">
        <EmptyState
          title={t('notFound.title')}
          description={t('notFound.body')}
          action={
            <Link to="/products" className="btn btn-primary">
              {t('nav.products')}
            </Link>
          }
        />
      </div>
    );
  }

  const isOwner = product.canEdit;
  const isAvailable = product.status === 'active';
  const images = product.images.length ? product.images : [{ url: product.primaryImage ?? asset('/media/products/p63.webp'), alt: product.title }];
  const canPhone = product.contactPreference === 'phone' || product.contactPreference === 'both';

  return (
    <div className="container-page py-7 md:py-10">
      <Breadcrumbs
        items={[
          { label: t('nav.home'), to: '/' },
          { label: localizedName(product.category.name), to: `/category/${product.category.slug}` },
          ...(product.subcategory ? [{ label: localizedName(product.subcategory.name), to: `/category/${product.category.slug}?subcategory=${product.subcategory.slug}` }] : []),
          { label: product.title },
        ]}
      />

      <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        {/* gallery */}
        <div>
          <div className="relative overflow-hidden rounded-2xl border border-line bg-sand">
            <img src={images[activeImage]?.url} alt={images[activeImage]?.alt ?? product.title} className="aspect-[4/3] w-full object-cover" />
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveImage((prev) => (prev - 1 + images.length) % images.length)}
                  className="absolute start-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-cream/90 text-ink shadow-soft hover:bg-cream"
                  aria-label={t('common.previous')}
                >
                  <ChevronLeft size={18} className="rtl:rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveImage((prev) => (prev + 1) % images.length)}
                  className="absolute end-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-cream/90 text-ink shadow-soft hover:bg-cream"
                  aria-label={t('common.next')}
                >
                  <ChevronRight size={18} className="rtl:rotate-180" />
                </button>
              </>
            )}
            <button type="button" onClick={() => setLightbox(true)} className="absolute bottom-3 end-3 grid h-9 w-9 place-items-center rounded-full bg-cream/90 text-ink shadow-soft hover:bg-cream" aria-label={t('listing.preview')}>
              <ZoomIn size={17} />
            </button>
            {!isAvailable && (
              <span className="absolute start-3 top-3 rounded-full bg-ink px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-cream">
                {product.status === 'sold' ? t('product.sold') : t('product.paused')}
              </span>
            )}
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {images.map((img, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setActiveImage(index)}
                  className={clsx('h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition sm:h-20 sm:w-24', index === activeImage ? 'border-clay' : 'border-transparent opacity-75 hover:opacity-100')}
                  aria-label={`${t('listing.preview')} ${index + 1}`}
                >
                  <img src={img.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}

          {/* description */}
          <div className="mt-8 rounded-2xl border border-line bg-cream p-5 sm:p-6">
            <h2 className="font-display text-xl text-ink">{t('product.description')}</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-soft">{product.description}</p>

            <div className="mt-6 grid gap-x-6 gap-y-3 border-t border-line pt-5 text-sm sm:grid-cols-2">
              <Detail label={t('product.condition')} value={CONDITION_LABELS[product.condition as Condition]?.[locale as 'fr' | 'ar' | 'en'] ?? product.condition} />
              {product.brand && <Detail label={t('product.brand')} value={product.brand} />}
              <Detail label={t('product.category')} value={localizedName(product.category.name)} />
              {product.subcategory && <Detail label={t('product.subcategory')} value={localizedName(product.subcategory.name)} />}
              <Detail label={t('product.location')} value={`${product.city}, ${product.wilaya}`} />
              <Detail label={t('product.published')} value={formatDate(product.publishedAt ?? product.createdAt)} />
              <Detail label={t('product.viewsCount')} value={String(product.viewCount)} />
              <Detail label={t('product.favoritesCount')} value={String(product.favoriteCount)} />
            </div>

            <div className="mt-5 rounded-xl border border-olive/20 bg-olive/5 p-4">
              <p className="flex items-center gap-2 text-xs font-bold text-olive">
                <ShieldCheck size={15} /> {t('product.safetyTitle')}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-soft/90">{t('product.safetyBody')}</p>
            </div>
          </div>

          {/* reviews */}
          <div className="mt-6 rounded-2xl border border-line bg-cream p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl text-ink">{t('product.reviewsTitle')}</h2>
              <Stars value={product.reviews?.average ?? product.seller.rating} count={product.reviews?.count ?? product.seller.ratingCount} />
            </div>
            {reviews.length === 0 ? (
              <p className="mt-4 text-sm text-muted">{t('store.noReviews')}</p>
            ) : (
              <ul className="mt-4 space-y-4">
                {reviews.map((review) => (
                  <li key={review.id} className="rounded-xl border border-line/80 bg-paper/60 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={review.buyerName ?? 'Buyer'} size={32} />
                        <div>
                          <p className="text-xs font-semibold text-ink">{review.buyerName}</p>
                          <p className="text-[10px] text-muted">{formatRelative(review.createdAt)}</p>
                        </div>
                      </div>
                      <Stars value={review.rating} showValue={false} />
                    </div>
                    {review.comment && <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">{review.comment}</p>}
                    {review.sellerResponse && (
                      <div className="mt-3 rounded-lg border-s-2 border-clay/40 bg-cream px-3 py-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-clay">{t('account.sellerResponse')}</p>
                        <p className="mt-1 text-xs text-ink-soft">{review.sellerResponse}</p>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* sidebar */}
        <div className="lg:sticky lg:top-40 lg:self-start">
          <div className="rounded-2xl border border-line bg-cream p-5 shadow-soft sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <ConditionBadge condition={product.condition} />
              <button type="button" onClick={share} className="text-[11px] font-semibold text-muted hover:text-clay">
                {t('common.copyLink')}
              </button>
            </div>
            <h1 className="mt-3 font-display text-2xl leading-snug text-ink sm:text-[1.75rem]">{product.title}</h1>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <p className="font-display text-3xl font-semibold text-ink">{formatPrice(product.price)}</p>
              {product.isNegotiable && <span className="badge badge-olive mb-1">{t('product.negotiable')}</span>}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
              <span className="flex items-center gap-1">
                <MapPin size={13} /> {product.city}, {product.wilaya}
              </span>
              <span className="flex items-center gap-1">
                <CalendarDays size={13} /> {formatRelative(product.publishedAt)}
              </span>
              <span className="flex items-center gap-1">
                <Eye size={13} /> {t('product.views', { n: product.viewCount })}
              </span>
            </div>

            {isOwner ? (
              <div className="mt-5 space-y-2">
                <Alert tone="info">{t('seller.dashboardSub')}</Alert>
                <Link to="/seller/listings" className="btn btn-dark btn-block">
                  {t('seller.listings')}
                </Link>
                <Link to={`/seller/listings/${product.id}/edit`} className="btn btn-outline btn-block">
                  {t('common.edit')}
                </Link>
              </div>
            ) : (
              <div className="mt-5 space-y-2">
                <button type="button" onClick={() => setOrderOpen(true)} disabled={!isAvailable} className="btn btn-primary btn-block btn-lg">
                  <ShoppingBag size={17} /> {t('product.buyNow')}
                </button>
                <button type="button" onClick={addToCart} disabled={!isAvailable} className="btn btn-outline btn-block">
                  <ShoppingBag size={16} /> {t('cart.add')}
                </button>
                <button type="button" onClick={() => setMessageOpen(true)} disabled={!isAvailable} className="btn btn-outline btn-block">
                  <MessageCircle size={16} /> {t('product.contactSeller')}
                </button>
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <button type="button" onClick={toggleFavorite} className={clsx('btn btn-cream', favorite && 'text-clay')} aria-pressed={favorite}>
                    <Heart size={16} className={favorite ? 'fill-current' : ''} /> {favorite ? t('product.favorited') : t('product.favorite')}
                  </button>
                  <button type="button" onClick={() => (user ? setReportOpen(true) : navigate(`/login?next=/product/${slug}`))} className="btn btn-ghost !px-3" aria-label={t('product.report')} title={t('product.report')}>
                    <Flag size={16} />
                  </button>
                </div>
                {canPhone && (
                  <div className="rounded-xl border border-line bg-paper px-3.5 py-2.5">
                    {user && product.seller.phone ? (
                      <a href={`tel:${product.seller.phone.replace(/\s/g, '')}`} className="flex items-center gap-2 text-sm font-semibold text-ink">
                        <Phone size={15} className="text-olive" /> {product.seller.phone}
                      </a>
                    ) : (
                      <Link to={`/login?next=/product/${slug}`} className="flex items-center gap-2 text-xs font-semibold text-clay">
                        <Phone size={14} /> {t('product.phoneHidden')}
                      </Link>
                    )}
                  </div>
                )}
                <p className="pt-1 text-center text-[10px] leading-relaxed text-muted">{t('product.quantityUnavailable')}</p>
              </div>
            )}
          </div>

          {/* seller card */}
          <div className="mt-4 rounded-2xl border border-line bg-cream p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted">{t('product.seller')}</p>
            <div className="mt-3 flex items-center gap-3">
              <Avatar name={product.seller.storeName ?? product.seller.name} src={product.seller.avatar} size={44} />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 truncate font-display text-base font-semibold text-ink">
                  {product.seller.storeName ?? product.seller.name}
                  {product.seller.verified && <BadgeCheck size={15} className="shrink-0 text-olive" />}
                </p>
                <div className="mt-0.5 flex items-center gap-2">
                  <Stars value={product.seller.rating} count={product.seller.ratingCount} size={12} />
                </div>
              </div>
            </div>
            <div className="mt-3 space-y-1.5 text-xs text-muted">
              {product.seller.city && (
                <p className="flex items-center gap-1.5">
                  <MapPin size={13} /> {product.seller.city}
                </p>
              )}
              <p className="flex items-center gap-1.5">
                <Package size={13} /> {product.seller.activeListings ?? 0} {t('store.active')}
              </p>
              <p className="flex items-center gap-1.5">
                <Truck size={13} /> {t('product.responseTime', { time: '24h' })}
              </p>
              {product.seller.joinedAt && (
                <p className="flex items-center gap-1.5">
                  <Store size={13} /> {t('common.memberSince')} {formatDate(product.seller.joinedAt, { month: 'long', year: 'numeric' })}
                </p>
              )}
            </div>
            {product.seller.storeSlug && (
              <Link to={`/store/${product.seller.storeSlug}`} className="btn btn-outline btn-block btn-sm mt-4">
                {t('product.visitStore')}
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* similar */}
      {similar.length > 0 && (
        <section className="mt-14">
          <h2 className="h-display mb-5 text-2xl text-ink">{t('product.similar')}</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {similar.slice(0, 8).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* lightbox */}
      {lightbox && (
        <div className="fixed inset-0 z-[95] grid place-items-center bg-ink/90 p-4" role="dialog" aria-modal="true">
          <button type="button" className="absolute end-4 top-4 rounded-full bg-cream/10 p-2 text-cream hover:bg-cream/20" onClick={() => setLightbox(false)} aria-label={t('common.close')}>
            <X size={22} />
          </button>
          <img src={images[activeImage]?.url} alt={product.title} className="max-h-[88vh] max-w-full rounded-xl object-contain" />
        </div>
      )}

      {/* message seller */}
      <Modal open={messageOpen} onClose={() => setMessageOpen(false)} title={t('product.messageTitle')}>
        <div className="mb-4 flex gap-3 rounded-xl border border-line bg-paper p-3">
          <img src={images[0].url} alt="" className="h-14 w-14 rounded-lg object-cover" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{product.title}</p>
            <p className="text-xs text-clay">{formatPrice(product.price)}</p>
          </div>
        </div>
        <form onSubmit={sendMessage} className="space-y-3">
          <textarea
            required
            rows={4}
            className="input resize-none"
            placeholder={t('product.messagePlaceholder')}
            value={messageBody}
            onChange={(e) => setMessageBody(e.target.value)}
            maxLength={2000}
          />
          <button type="submit" disabled={messageBusy} className="btn btn-primary btn-block">
            {messageBusy ? <Loader2 size={16} className="animate-spin" /> : <MessageCircle size={16} />}
            {messageBusy ? t('product.sendingMessage') : t('common.send')}
          </button>
        </form>
      </Modal>

      {/* report */}
      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title={t('product.reportTitle')}>
        <form onSubmit={submitReport} className="space-y-4">
          <div>
            <label className="label" htmlFor="report-reason">
              {t('product.reportReason')}
            </label>
            <select id="report-reason" className="input" value={reportReason} onChange={(e) => setReportReason(e.target.value)}>
              {REPORT_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {t(`report.${reason}` as 'report.other')}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="report-details">
              {t('product.reportDetails')}
            </label>
            <textarea id="report-details" rows={3} className="input resize-none" value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} maxLength={1000} />
          </div>
          <button type="submit" className="btn btn-danger btn-block">
            <Flag size={15} /> {t('product.report')}
          </button>
        </form>
      </Modal>

      {/* order */}
      <Modal
        open={orderOpen}
        onClose={() => {
          setOrderOpen(false);
          if (orderDone) navigate('/account/purchases');
        }}
        title={orderDone ? t('product.orderPlaced') : t('product.orderTitle')}
        size="md"
      >
        {orderDone ? (
          <div className="space-y-4 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-olive/10 text-olive">
              <ShoppingBag size={26} />
            </span>
            <p className="text-sm text-muted">{t('product.orderNote')}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Link to="/account/purchases" className="btn btn-primary">
                {t('nav.purchases')}
              </Link>
              <button type="button" className="btn btn-outline" onClick={() => setOrderOpen(false)}>
                {t('common.close')}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submitOrder} className="space-y-4">
            <div className="flex gap-3 rounded-xl border border-line bg-paper p-3">
              <img src={images[0].url} alt="" className="h-14 w-14 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{product.title}</p>
                <p className="text-xs text-clay">{formatPrice(product.price)}</p>
              </div>
              <span className="self-center text-xs text-muted">×1</span>
            </div>
            {orderError && <Alert tone="danger">{orderError}</Alert>}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="order-name">
                  {t('product.deliveryName')}
                </label>
                <input id="order-name" required className="input" value={orderForm.deliveryName} onChange={(e) => setOrderForm({ ...orderForm, deliveryName: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="order-phone">
                  {t('product.deliveryPhone')}
                </label>
                <input id="order-phone" required className="input" value={orderForm.deliveryPhone} onChange={(e) => setOrderForm({ ...orderForm, deliveryPhone: e.target.value })} placeholder="0550 00 00 00" />
                <FieldError message={orderForm.deliveryPhone && !/^(\+213|0)[5-7]\d{8}$/.test(orderForm.deliveryPhone.replace(/\s/g, '')) ? t('auth.phone') : undefined} />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="order-address">
                {t('product.deliveryAddress')}
              </label>
              <input id="order-address" required className="input" value={orderForm.deliveryAddress} onChange={(e) => setOrderForm({ ...orderForm, deliveryAddress: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="order-city">
                {t('product.deliveryCity')}
              </label>
              <input id="order-city" required className="input" value={orderForm.deliveryCity} onChange={(e) => setOrderForm({ ...orderForm, deliveryCity: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="order-payment">
                {t('product.paymentMethod')}
              </label>
              <select id="order-payment" className="input" value={orderForm.paymentMethod} onChange={(e) => setOrderForm({ ...orderForm, paymentMethod: e.target.value })}>
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {t(`payment.${method}` as 'payment.cod')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="order-notes">
                {t('product.orderNotes')} ({t('common.optional')})
              </label>
              <textarea id="order-notes" rows={2} className="input resize-none" value={orderForm.notes} onChange={(e) => setOrderForm({ ...orderForm, notes: e.target.value })} maxLength={500} />
            </div>
            <Alert tone="info">{t('product.orderNote')}</Alert>
            <button type="submit" disabled={orderBusy} className="btn btn-primary btn-block btn-lg">
              {orderBusy ? <Loader2 size={16} className="animate-spin" /> : <ShoppingBag size={16} />}
              {t('product.orderConfirm')} · {formatPrice(product.price)}
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line/50 pb-1.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-end text-xs font-semibold text-ink">{value}</dd>
    </div>
  );
}
