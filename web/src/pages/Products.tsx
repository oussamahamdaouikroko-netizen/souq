import { useSearchParams } from 'react-router-dom';
import { ProductBrowser } from '../components/ProductBrowser';
import { useI18n } from '../lib/i18n';
import { usePageMeta } from '../lib/seo';

export default function ProductsPage() {
  const { t } = useI18n();
  usePageMeta({
    title: t('products.title'),
    description: t('products.subtitle'),
  });
  return <ProductBrowser title={t('products.title')} subtitle={t('products.subtitle')} />;
}

export function SearchPage() {
  const [params] = useSearchParams();
  const { t } = useI18n();
  const q = params.get('q') ?? '';
  usePageMeta({
    title: q ? t('search.resultsFor', { q }) : t('common.search'),
    description: q ? `${t('search.resultsFor', { q })} — ${t('brand.tagline')}` : t('products.subtitle'),
  });
  return (
    <ProductBrowser
      title={q ? t('search.resultsFor', { q }) : t('common.search')}
      subtitle={t('products.subtitle')}
      defaultSort="popular"
    />
  );
}
