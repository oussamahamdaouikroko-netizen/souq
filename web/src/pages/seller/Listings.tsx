import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Eye, Heart, MoreHorizontal, Package, Pause, Pencil, Play, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { api, type Pagination, type Product } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useToast } from '../../lib/toast';
import { AccountLayout } from '../../components/AccountLayout';
import { Alert, EmptyState, Modal, PageLoader, Pagination as Pager, Tabs, ConditionBadge } from '../../components/ui';
import { usePageMeta } from '../../lib/seo';
import type { TranslationKey } from '../../lib/translations';

const STATUS_TABS: { key: string; label: TranslationKey }[] = [
  { key: '', label: 'seller.tabAll' },
  { key: 'active', label: 'seller.status.active' },
  { key: 'paused', label: 'seller.status.paused' },
  { key: 'sold', label: 'seller.status.sold' },
  { key: 'draft', label: 'seller.status.draft' },
  { key: 'expired', label: 'seller.status.expired' },
];

export default function SellerListingsPage() {
  const { t, formatPrice, formatDate } = useI18n();
  const { notify } = useToast();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const page = Number(params.get('page') ?? 1) || 1;
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  usePageMeta({ title: t('seller.listings') });

  const load = () => {
    setLoading(true);
    api
      .get<{ products: Product[]; pagination: Pagination }>('/seller/products', { status: status || undefined, page, limit: 20, q: search || undefined })
      .then((data) => {
        setProducts(data.products);
        setPagination(data.pagination);
      })
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, [status, page]);

  const setStatus = (next: string) => {
    const searchParams = new URLSearchParams();
    if (next) searchParams.set('status', next);
    setParams(searchParams);
    setMenuFor(null);
  };

  const changeStatus = async (product: Product, next: string) => {
    try {
      if (next === 'renew') await api.post(`/products/${product.id}/renew`);
      else await api.post(`/products/${product.id}/status`, { status: next });
      notify(t('common.saved'));
      setMenuFor(null);
      load();
    } catch (error) {
      notify(error instanceof Error ? error.message : t('common.error'), 'error');
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      await api.delete(`/products/${deleting.id}`);
      notify(t('common.deleted'));
      setDeleting(null);
      load();
    } catch (error) {
      notify(error instanceof Error ? error.message : t('common.error'), 'error');
    }
  };

  return (
    <AccountLayout
      area="seller"
      title={t('seller.listings')}
      subtitle={t('seller.listingsSub')}
      action={
        <Link to="/seller/listings/new" className="btn btn-primary btn-sm">
          <Plus size={14} /> {t('seller.newListing')}
        </Link>
      }
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs tabs={STATUS_TABS.map((tab) => ({ key: tab.key, label: t(tab.label) }))} active={status} onChange={setStatus} />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          className="flex gap-2"
        >
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('common.search')} className="input !py-2 ps-8 text-xs" aria-label={t('common.search')} />
          </div>
          <button type="submit" className="btn btn-outline btn-sm">{t('common.search')}</button>
        </form>
      </div>

      {loading ? (
        <PageLoader />
      ) : products.length === 0 ? (
        <EmptyState
          icon={<Package size={22} />}
          title={t('seller.noListings')}
          description={t('seller.listingsSub')}
          action={<Link to="/seller/listings/new" className="btn btn-primary">{t('seller.newListing')}</Link>}
        />
      ) : (
        <div className="space-y-2">
          {products.map((product) => {
            const statusKey = `seller.status.${product.status}` as TranslationKey;
            return (
              <article key={product.id} className="card flex flex-wrap items-center gap-3 p-3 sm:p-4">
                <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-sand">
                  {product.primaryImage && <img src={product.primaryImage} alt="" className="h-full w-full object-cover" loading="lazy" />}
                </div>
                <div className="min-w-0 flex-1">
                  <Link to={`/product/${product.slug}`} className="line-clamp-1 text-sm font-semibold text-ink hover:text-clay">
                    {product.title}
                  </Link>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                    <span className="font-semibold text-clay">{formatPrice(product.price)}</span>
                    <ConditionBadge condition={product.condition} />
                    <span className={clsx('badge', product.status === 'active' ? 'badge-olive' : product.status === 'sold' ? 'badge-ink' : 'badge-sand')}>{t(statusKey)}</span>
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-3 text-[10px] text-muted">
                    <span className="flex items-center gap-1"><Eye size={11} /> {product.viewCount}</span>
                    <span className="flex items-center gap-1"><Heart size={11} /> {product.favoriteCount}</span>
                    <span>{formatDate(product.createdAt)}</span>
                    {product.expiresAt && <span>· {t('common.date')} {formatDate(product.expiresAt)}</span>}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Link to={`/seller/listings/${product.id}/edit`} className="btn btn-outline btn-sm">
                    <Pencil size={13} /> <span className="hidden sm:inline">{t('common.edit')}</span>
                  </Link>
                  <div className="relative">
                    <button type="button" onClick={() => setMenuFor(menuFor === product.id ? null : product.id)} className="btn btn-cream !px-2.5" aria-label={t('common.actions')}>
                      <MoreHorizontal size={16} />
                    </button>
                    {menuFor === product.id && (
                      <>
                        <button type="button" className="fixed inset-0 z-10 cursor-default" aria-label={t('common.close')} onClick={() => setMenuFor(null)} />
                        <div className="absolute end-0 top-10 z-20 w-44 rounded-xl border border-line bg-cream p-1 shadow-lift">
                          {product.status === 'active' ? (
                            <MenuItem icon={<Pause size={14} />} label={t('seller.pause')} onClick={() => changeStatus(product, 'paused')} />
                          ) : product.status === 'expired' || product.status === 'paused' || product.status === 'sold' ? (
                            <MenuItem icon={<RefreshCw size={14} />} label={t('seller.renew')} onClick={() => changeStatus(product, 'renew')} />
                          ) : (
                            <MenuItem icon={<Play size={14} />} label={t('seller.activate')} onClick={() => changeStatus(product, 'active')} />
                          )}
                          {product.status !== 'sold' && <MenuItem icon={<Package size={14} />} label={t('seller.markSold')} onClick={() => changeStatus(product, 'sold')} />}
                          <MenuItem icon={<Trash2 size={14} />} label={t('common.delete')} danger onClick={() => { setMenuFor(null); setDeleting(product); }} />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
          <Pager
            page={pagination.page}
            totalPages={pagination.totalPages}
            onChange={(next) => {
              const searchParams = new URLSearchParams(params);
              if (next <= 1) searchParams.delete('page');
              else searchParams.set('page', String(next));
              setParams(searchParams);
            }}
          />
        </div>
      )}

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title={t('common.delete')}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setDeleting(null)}>{t('common.cancel')}</button>
            <button type="button" className="btn btn-danger btn-sm" onClick={remove}>{t('common.delete')}</button>
          </>
        }
      >
        <Alert tone="warning">{t('seller.deleteConfirm')}</Alert>
        <p className="mt-2 text-sm font-semibold text-ink">{deleting?.title}</p>
      </Modal>
    </AccountLayout>
  );
}

function MenuItem({ icon, label, onClick, danger }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={clsx('flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium hover:bg-sand', danger ? 'text-clay' : 'text-ink-soft')}>
      {icon}
      {label}
    </button>
  );
}
