import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { api, type Category } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { ProductBrowser } from '../components/ProductBrowser';
import { CategoryIcon } from '../components/CategoryIcon';
import { Breadcrumbs, PageLoader } from '../components/ui';
import { usePageMeta } from '../lib/seo';

export default function CategoryPage() {
  const { slug = '' } = useParams();
  const { t, localizedName } = useI18n();
  const [category, setCategory] = useState<Category | null>(null);
  const [stats, setStats] = useState<{ total: number; minPrice: number; maxPrice: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get<{ category: Category; stats: { total: number; minPrice: number; maxPrice: number } }>(`/categories/${slug}`)
      .then((data) => {
        if (cancelled) return;
        setCategory(data.category);
        setStats(data.stats);
      })
      .catch(() => !cancelled && setNotFound(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [slug]);

  usePageMeta({
    title: category ? localizedName(category.name) : t('nav.categories'),
    description: category ? `${t('category.title', { name: localizedName(category.name) })} — ${t('brand.tagline')}` : undefined,
  });

  if (loading) return <PageLoader />;
  if (notFound || !category) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="h-display text-2xl">{t('notFound.title')}</h1>
        <Link to="/categories" className="btn btn-primary mt-5">
          {t('nav.categories')}
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="border-b border-line bg-cream">
        <div className="container-page py-7">
          <Breadcrumbs items={[{ label: t('nav.home'), to: '/' }, { label: t('nav.categories'), to: '/categories' }, { label: localizedName(category.name) }]} />
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-clay/10 text-clay">
                <CategoryIcon name={category.icon} size={24} />
              </span>
              <div>
                <h1 className="h-display text-3xl text-ink">{localizedName(category.name)}</h1>
                <p className="mt-1 text-xs text-muted">
                  {t('category.count', { n: stats?.total ?? category.productCount })} · {t('common.price')} {stats?.minPrice ? new Intl.NumberFormat('fr-FR').format(stats.minPrice) : '—'} –{' '}
                  {stats?.maxPrice ? new Intl.NumberFormat('fr-FR').format(stats.maxPrice) : '—'} DA
                </p>
              </div>
            </div>
            {category.imageUrl && (
              <img src={category.imageUrl} alt="" aria-hidden="true" className="hidden h-20 w-40 rounded-xl object-cover shadow-soft md:block" loading="lazy" />
            )}
          </div>
          {category.subcategories.length > 0 && (
            <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-1">
              {category.subcategories.map((sub) => (
                <Link key={sub.id} to={`/category/${category.slug}?subcategory=${sub.slug}`} className="chip shrink-0">
                  {localizedName(sub.name)}
                  <ArrowRight size={12} className="rtl:rotate-180" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <ProductBrowser
        title={t('category.title', { name: localizedName(category.name) })}
        lockedCategory={category.slug}
        header={<div className="hidden" aria-hidden="true" />}
      />
    </div>
  );
}
