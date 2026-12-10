import { useState } from 'react';
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import clsx from 'clsx';
import { CONDITIONS, CONDITION_LABELS, WILAYAS, type Condition } from '../../../shared/constants';
import { useI18n } from '../lib/i18n';
import type { Category } from '../lib/api';

export interface ProductFiltersValue {
  q: string;
  category: string;
  subcategory: string;
  conditions: string[];
  minPrice: string;
  maxPrice: string;
  wilaya: string;
  negotiable: boolean;
}

export const EMPTY_FILTERS: ProductFiltersValue = {
  q: '',
  category: '',
  subcategory: '',
  conditions: [],
  minPrice: '',
  maxPrice: '',
  wilaya: '',
  negotiable: false,
};

export function countActiveFilters(filters: ProductFiltersValue) {
  let count = 0;
  if (filters.q) count++;
  if (filters.category) count++;
  if (filters.subcategory) count++;
  if (filters.conditions.length) count++;
  if (filters.minPrice) count++;
  if (filters.maxPrice) count++;
  if (filters.wilaya) count++;
  if (filters.negotiable) count++;
  return count;
}

export function filtersFromParams(params: URLSearchParams): ProductFiltersValue {
  return {
    q: params.get('q') ?? '',
    category: params.get('category') ?? '',
    subcategory: params.get('subcategory') ?? '',
    conditions: (params.get('condition') ?? '').split(',').filter(Boolean),
    minPrice: params.get('minPrice') ?? '',
    maxPrice: params.get('maxPrice') ?? '',
    wilaya: params.get('wilaya') ?? '',
    negotiable: params.get('negotiable') === '1',
  };
}

export function filtersToParams(filters: ProductFiltersValue): Record<string, string> {
  const out: Record<string, string> = {};
  if (filters.q) out.q = filters.q;
  if (filters.category) out.category = filters.category;
  if (filters.subcategory) out.subcategory = filters.subcategory;
  if (filters.conditions.length) out.condition = filters.conditions.join(',');
  if (filters.minPrice) out.minPrice = filters.minPrice;
  if (filters.maxPrice) out.maxPrice = filters.maxPrice;
  if (filters.wilaya) out.wilaya = filters.wilaya;
  if (filters.negotiable) out.negotiable = '1';
  return out;
}

export function FilterPanel({
  value,
  onChange,
  onReset,
  categories,
  showCategory = true,
  showKeyword = false,
  className,
}: {
  value: ProductFiltersValue;
  onChange: (patch: Partial<ProductFiltersValue>) => void;
  onReset: () => void;
  categories: Category[];
  showCategory?: boolean;
  showKeyword?: boolean;
  className?: string;
}) {
  const { t, locale, localizedName } = useI18n();
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    category: true,
    condition: true,
    price: true,
    location: true,
  });
  const toggle = (key: string) => setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const selectedCategory = categories.find((c) => c.slug === value.category);
  const activeCount = countActiveFilters(value);

  return (
    <div className={clsx('card p-4 sm:p-5', className)}>
      <div className="mb-4 flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-bold text-ink">
          <SlidersHorizontal size={15} className="text-clay" />
          {t('common.filters')}
          {activeCount > 0 && <span className="rounded-full bg-clay px-1.5 py-0.5 text-[10px] font-bold text-cream">{activeCount}</span>}
        </p>
        {activeCount > 0 && (
          <button type="button" onClick={onReset} className="flex items-center gap-1 text-[11px] font-semibold text-clay hover:underline">
            <X size={12} /> {t('common.clear')}
          </button>
        )}
      </div>

      {showKeyword && (
        <div className="mb-4">
          <label className="label" htmlFor="filter-q">
            {t('search.keyword')}
          </label>
          <input
            id="filter-q"
            type="search"
            className="input"
            value={value.q}
            onChange={(e) => onChange({ q: e.target.value })}
            placeholder={t('search.placeholder')}
          />
        </div>
      )}

      {showCategory && (
        <Section title={t('nav.categories')} open={openSections.category} onToggle={() => toggle('category')}>
          <select className="input mb-2" value={value.category} onChange={(e) => onChange({ category: e.target.value, subcategory: '' })} aria-label={t('nav.categories')}>
            <option value="">{t('common.all')}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {localizedName(cat.name)}
              </option>
            ))}
          </select>
          {selectedCategory && selectedCategory.subcategories.length > 0 && (
            <div className="mt-2 space-y-1">
              {selectedCategory.subcategories.map((sub) => (
                <label key={sub.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-1 py-1 text-xs hover:bg-sand/60">
                  <input
                    type="radio"
                    name="subcategory"
                    className="accent-[#b1502c]"
                    checked={value.subcategory === sub.slug}
                    onChange={() => onChange({ subcategory: sub.slug })}
                  />
                  <span className={clsx(value.subcategory === sub.slug ? 'font-semibold text-ink' : 'text-muted')}>{localizedName(sub.name)}</span>
                  {typeof sub.productCount === 'number' && <span className="ms-auto text-[10px] text-muted">{sub.productCount}</span>}
                </label>
              ))}
              {value.subcategory && (
                <button type="button" onClick={() => onChange({ subcategory: '' })} className="mt-1 text-[11px] font-medium text-clay hover:underline">
                  {t('common.clear')}
                </button>
              )}
            </div>
          )}
        </Section>
      )}

      <Section title={t('search.condition')} open={openSections.condition} onToggle={() => toggle('condition')}>
        <div className="space-y-1">
          {CONDITIONS.map((condition: Condition) => (
            <label key={condition} className="flex cursor-pointer items-center gap-2 rounded-lg px-1 py-1 text-xs hover:bg-sand/60">
              <input
                type="checkbox"
                className="accent-[#b1502c]"
                checked={value.conditions.includes(condition)}
                onChange={(e) =>
                  onChange({
                    conditions: e.target.checked ? [...value.conditions, condition] : value.conditions.filter((c) => c !== condition),
                  })
                }
              />
              <span className={value.conditions.includes(condition) ? 'font-semibold text-ink' : 'text-muted'}>
                {CONDITION_LABELS[condition][locale as 'fr' | 'ar' | 'en']}
              </span>
            </label>
          ))}
        </div>
      </Section>

      <Section title={t('common.price')} open={openSections.price} onToggle={() => toggle('price')}>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            className="input"
            placeholder={t('search.minPrice')}
            aria-label={t('search.minPrice')}
            value={value.minPrice}
            onChange={(e) => onChange({ minPrice: e.target.value })}
          />
          <span className="text-muted">–</span>
          <input
            type="number"
            min={0}
            className="input"
            placeholder={t('search.maxPrice')}
            aria-label={t('search.maxPrice')}
            value={value.maxPrice}
            onChange={(e) => onChange({ maxPrice: e.target.value })}
          />
        </div>
        <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-xs text-muted">
          <input type="checkbox" className="accent-[#b1502c]" checked={value.negotiable} onChange={(e) => onChange({ negotiable: e.target.checked })} />
          {t('search.negotiableOnly')}
        </label>
      </Section>

      <Section title={t('search.location')} open={openSections.location} onToggle={() => toggle('location')}>
        <select className="input" value={value.wilaya} onChange={(e) => onChange({ wilaya: e.target.value })} aria-label={t('common.wilaya')}>
          <option value="">{t('common.all')}</option>
          {WILAYAS.map((w) => (
            <option key={w.code} value={w.name}>
              {locale === 'ar' ? w.nameAr : w.name}
            </option>
          ))}
        </select>
      </Section>
    </div>
  );
}

function Section({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <div className="border-t border-line py-3 first:border-t-0 first:pt-0 last:pb-0">
      <button type="button" onClick={onToggle} className="flex w-full items-center justify-between text-xs font-bold uppercase tracking-[0.1em] text-ink-soft" aria-expanded={open}>
        {title}
        <ChevronDown size={14} className={clsx('text-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}

export function SortSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useI18n();
  const options = [
    ['newest', 'sort.newest'],
    ['oldest', 'sort.oldest'],
    ['price_asc', 'sort.priceAsc'],
    ['price_desc', 'sort.priceDesc'],
    ['popular', 'sort.popular'],
    ['rating', 'sort.rating'],
  ] as const;
  return (
    <label className="flex items-center gap-2 text-xs text-muted">
      <span className="hidden sm:inline">{t('common.sortBy')}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="input !w-auto !py-2 text-xs font-semibold text-ink" aria-label={t('common.sortBy')}>
        {options.map(([key, label]) => (
          <option key={key} value={key}>
            {t(label)}
          </option>
        ))}
      </select>
    </label>
  );
}
