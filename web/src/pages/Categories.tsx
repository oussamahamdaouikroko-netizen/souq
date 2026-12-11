import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useCatalog } from '../lib/catalog';
import { useI18n } from '../lib/i18n';
import { CategoryIcon } from '../components/CategoryIcon';
import { Breadcrumbs, SectionHeader } from '../components/ui';
import { usePageMeta } from '../lib/seo';

export default function CategoriesPage() {
  const { categories } = useCatalog();
  const { t, localizedName } = useI18n();
  usePageMeta({ title: t('nav.categories'), description: t('home.featuredCategories') });

  return (
    <div className="container-page py-8 md:py-10">
      <Breadcrumbs items={[{ label: t('nav.home'), to: '/' }, { label: t('nav.categories') }]} />
      <h1 className="sr-only">{t('nav.categories')}</h1>
      <SectionHeader eyebrow={t('nav.browse')} title={t('nav.categories')} subtitle={t('home.featuredCategories')} />

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => (
          <div key={category.id} className="card overflow-hidden">
            <Link to={`/category/${category.slug}`} className="group relative block h-36 overflow-hidden bg-sand">
              {category.imageUrl ? (
                <img src={category.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
              ) : (
                <div className="grid h-full w-full place-items-center bg-clay/10 text-clay">
                  <CategoryIcon name={category.icon} size={34} />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-4">
                <div className="flex items-center gap-2.5 text-cream">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-cream/15 backdrop-blur">
                    <CategoryIcon name={category.icon} size={17} />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-semibold leading-tight">{localizedName(category.name)}</h2>
                    <p className="text-[10px] text-cream/70">{t('category.count', { n: category.productCount })}</p>
                  </div>
                </div>
                <ArrowRight size={16} className="text-cream/70 transition group-hover:translate-x-1 rtl:rotate-180" />
              </div>
            </Link>
            <div className="flex flex-wrap gap-1.5 p-4">
              {category.subcategories.slice(0, 6).map((sub) => (
                <Link key={sub.id} to={`/category/${category.slug}?subcategory=${sub.slug}`} className="chip !px-2.5 !py-1 !text-[11px]">
                  {localizedName(sub.name)}
                </Link>
              ))}
              {category.subcategories.length > 6 && (
                <Link to={`/category/${category.slug}`} className="chip chip-active !px-2.5 !py-1 !text-[11px]">
                  +{category.subcategories.length - 6}
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
