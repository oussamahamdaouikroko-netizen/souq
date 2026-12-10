import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Pause, Play, Search, Star, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { api, type Category, type Pagination } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useToast } from '../../lib/toast';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert, EmptyState, Modal, Pagination as Pager, PageLoader } from '../../components/ui';
import { usePageMeta } from '../../lib/seo';

interface AdminProduct {
  id: string;
  slug: string;
  title: string;
  price: number;
  status: string;
  isFeatured: boolean;
  isDemo: boolean;
  views: number;
  createdAt: string;
  seller: { email: string; name: string | null };
  category: string | null;
  image: string | null;
}

export default function AdminListingsPage() {
  const { t, formatPrice, formatDate } = useI18n();
  const { notify } = useToast();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState<AdminProduct | null>(null);
  const [error, setError] = useState<string | null>(null);
  usePageMeta({ title: t('admin.listings') });

  const load = () => {
    setLoading(true);
    api
      .get<{ products: AdminProduct[]; pagination: Pagination }>('/admin/products', { page, limit: 20, q: search || undefined, status: status || undefined, category: category || undefined })
      .then((data) => {
        setProducts(data.products);
        setPagination(data.pagination);
      })
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, [page, search, status, category]);
  useEffect(() => {
    api.get<{ categories: Category[] }>('/categories').then((data) => setCategories(data.categories)).catch(() => undefined);
  }, []);

  const patch = async (product: AdminProduct, body: Record<string, unknown>) => {
    setError(null);
    try {
      await api.patch(`/admin/products/${product.id}`, body);
      notify(t('common.saved'));
      setRemoving(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  return (
    <AdminLayout title={t('admin.listings')} subtitle={t('admin.listingsSub')}>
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
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('admin.searchListings')} className="input !py-2 ps-8 text-xs" />
          </div>
          <button type="submit" className="btn btn-outline btn-sm">{t('common.search')}</button>
        </form>
        <select className="input !w-auto !py-2 text-xs" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">{t('admin.allStatuses')}</option>
          {['active', 'paused', 'sold', 'draft', 'expired', 'removed'].map((option) => (
            <option key={option} value={option}>{t(`seller.status.${option}` as 'seller.status.active')}</option>
          ))}
        </select>
        <select className="input !w-auto !py-2 text-xs" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
          <option value="">{t('admin.allCategories')}</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>{cat.name.fr}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <PageLoader />
      ) : products.length === 0 ? (
        <EmptyState title={t('admin.noListings')} />
      ) : (
        <div className="card overflow-hidden">
          <div className="table-wrap">
            <table className="table-souq">
              <thead>
                <tr>
                  <th>{t('admin.listing')}</th>
                  <th className="hidden sm:table-cell">{t('admin.seller')}</th>
                  <th>{t('common.price')}</th>
                  <th>{t('admin.status')}</th>
                  <th className="hidden md:table-cell">{t('admin.date')}</th>
                  <th className="text-end">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="h-9 w-11 shrink-0 overflow-hidden rounded bg-sand">
                          {product.image && <img src={product.image} alt="" className="h-full w-full object-cover" loading="lazy" />}
                        </div>
                        <div className="min-w-0">
                          <Link to={`/product/${product.slug}`} className="line-clamp-1 text-xs font-semibold text-ink hover:text-clay">{product.title}</Link>
                          <p className="text-[10px] text-muted">
                            {product.category} {product.isDemo && <span className="badge badge-sand ms-1">demo</span>}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="hidden sm:table-cell">
                      <p className="text-[11px] text-ink-soft">{product.seller.name ?? '—'}</p>
                      <p className="text-[10px] text-muted">{product.seller.email}</p>
                    </td>
                    <td className="whitespace-nowrap text-[11px] font-semibold text-ink">{formatPrice(product.price)}</td>
                    <td>
                      <span className={clsx('badge', product.status === 'active' ? 'badge-olive' : product.status === 'sold' ? 'badge-ink' : 'badge-sand')}>
                        {t(`seller.status.${product.status}` as 'seller.status.active')}
                      </span>
                      <p className="mt-0.5 flex items-center gap-1 text-[9px] text-muted"><Eye size={10} /> {product.views}</p>
                    </td>
                    <td className="hidden text-[11px] text-muted md:table-cell">{formatDate(product.createdAt)}</td>
                    <td>
                      <div className="flex flex-wrap justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => patch(product, { isFeatured: !product.isFeatured })}
                          className={clsx('btn btn-cream btn-sm', product.isFeatured && '!text-gold')}
                          title={t('admin.feature')}
                        >
                          <Star size={13} className={product.isFeatured ? 'fill-gold text-gold' : undefined} />
                        </button>
                        {product.status === 'active' ? (
                          <button type="button" onClick={() => patch(product, { status: 'paused' })} className="btn btn-cream btn-sm" title={t('seller.pause')}>
                            <Pause size={13} />
                          </button>
                        ) : (
                          <button type="button" onClick={() => patch(product, { status: 'active' })} className="btn btn-cream btn-sm" title={t('seller.activate')}>
                            <Play size={13} />
                          </button>
                        )}
                        <button type="button" onClick={() => setRemoving(product)} className="btn btn-cream btn-sm !text-clay" title={t('admin.remove')}>
                          <Trash2 size={13} />
                        </button>
                      </div>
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

      <Modal
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        title={t('admin.removeListing')}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setRemoving(null)}>{t('common.cancel')}</button>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => removing && patch(removing, { status: 'removed' })}>{t('admin.remove')}</button>
          </>
        }
      >
        {error && <Alert tone="danger">{error}</Alert>}
        <p className="mt-2 text-sm font-semibold text-ink">{removing?.title}</p>
        <p className="mt-1 text-xs text-muted">{t('admin.removeHint')}</p>
      </Modal>
    </AdminLayout>
  );
}
