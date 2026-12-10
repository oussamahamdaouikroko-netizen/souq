import { useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LayoutGrid, List, SlidersHorizontal, X } from 'lucide-react';
import clsx from 'clsx';
import { useCatalog } from '../lib/catalog';
import { useI18n } from '../lib/i18n';
import { useProducts } from '../lib/useProducts';
import { ProductCard, ProductRow } from './ProductCard';
import { EMPTY_FILTERS, FilterPanel, filtersFromParams, filtersToParams, SortSelect, type ProductFiltersValue } from './Filters';
import { EmptyState, Pagination, SkeletonCards } from './ui';

export function ProductBrowser({
  title,
  subtitle,
  lockedCategory,
  header,
  defaultSort = 'newest',
}: {
  title: string;
  subtitle?: string;
  lockedCategory?: string;
  header?: ReactNode;
  defaultSort?: string;
}) {
  const { t } = useI18n();
  const { categories } = useCatalog();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [mobileFilters, setMobileFilters] = useState(false);

  const filters = useMemo(() => {
    const parsed = filtersFromParams(params);
    return lockedCategory ? { ...parsed, category: lockedCategory } : parsed;
  }, [params, lockedCategory]);
  const sort = params.get('sort') ?? defaultSort;
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);

  const query = useMemo(
    () => ({
      ...filtersToParams(filters),
      category: lockedCategory ?? filters.category,
      sort,
      page,
      limit: 24,
    }),
    [filters, lockedCategory, sort, page],
  );

  const { products, pagination, loading, error } = useProducts(query);

  const updateFilters = (patch: Partial<ProductFiltersValue>) => {
    const next = { ...filters, ...patch };
    const nextParams = filtersToParams(next);
    if (lockedCategory) delete nextParams.category;
    const search = new URLSearchParams(nextParams);
    if (sort !== defaultSort) search.set('sort', sort);
    setParams(search, { replace: true });
  };

  const resetFilters = () => {
    const search = new URLSearchParams();
    if (sort !== defaultSort) search.set('sort', sort);
    setParams(search, { replace: true });
  };

  const changeSort = (value: string) => {
    const search = new URLSearchParams(params);
    if (value === defaultSort) search.delete('sort');
    else search.set('sort', value);
    search.delete('page');
    setParams(search, { replace: true });
  };

  const goToPage = (next: number) => {
    const search = new URLSearchParams(params);
    if (next <= 1) search.delete('page');
    else search.set('page', String(next));
    setParams(search);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const from = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const to = Math.min(pagination.total, pagination.page * pagination.limit);

  return (
    <div className="container-page py-8 md:py-10">
      {header ?? (
        <div className="mb-7">
          <h1 className="h-display text-3xl text-ink sm:text-4xl">{title}</h1>
          {subtitle && <p className="mt-2 max-w-2xl text-sm text-muted">{subtitle}</p>}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[16rem_1fr] xl:grid-cols-[17rem_1fr]">
        <aside className={clsx('lg:block', mobileFilters ? 'block' : 'hidden')}>
          <div className="lg:sticky lg:top-36">
            <FilterPanel
              value={filters}
              onChange={updateFilters}
              onReset={resetFilters}
              categories={categories}
              showCategory={!lockedCategory}
              showKeyword
            />
          </div>
        </aside>

        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setMobileFilters((v) => !v)} className="btn btn-outline btn-sm lg:hidden">
                {mobileFilters ? <X size={14} /> : <SlidersHorizontal size={14} />}
                {t('common.filters')}
              </button>
              <p className="text-xs text-muted">
                {loading ? t('common.loading') : t('products.showing', { from, to, total: pagination.total })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="hidden overflow-hidden rounded-full border border-line sm:flex">
                <button
                  type="button"
                  onClick={() => setView('grid')}
                  aria-label={t('products.grid')}
                  aria-pressed={view === 'grid'}
                  className={clsx('grid h-8 w-8 place-items-center', view === 'grid' ? 'bg-ink text-cream' : 'text-muted hover:bg-sand')}
                >
                  <LayoutGrid size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setView('list')}
                  aria-label={t('products.list')}
                  aria-pressed={view === 'list'}
                  className={clsx('grid h-8 w-8 place-items-center', view === 'list' ? 'bg-ink text-cream' : 'text-muted hover:bg-sand')}
                >
                  <List size={14} />
                </button>
              </div>
              <SortSelect value={sort} onChange={changeSort} />
            </div>
          </div>

          {loading ? (
            <SkeletonCards count={9} />
          ) : error ? (
            <EmptyState title={t('error.title')} description={t('error.body')} />
          ) : products.length === 0 ? (
            <EmptyState
              title={t('products.none')}
              description={t('products.clearFilters')}
              action={
                <button type="button" onClick={resetFilters} className="btn btn-primary">
                  {t('products.clearFilters')}
                </button>
              }
            />
          ) : view === 'grid' ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {products.map((product) => (
                <ProductRow key={product.id} product={product} />
              ))}
            </div>
          )}

          <Pagination page={pagination.page} totalPages={pagination.totalPages} onChange={goToPage} />
        </div>
      </div>
    </div>
  );
}
