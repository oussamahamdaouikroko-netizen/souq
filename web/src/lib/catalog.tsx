import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, type Category } from './api';

interface PublicSettings {
  site_name?: string;
  support_email?: string;
  support_phone?: string;
  currency?: string;
  listing_days?: number;
  payment_methods?: string[];
  announcement?: string;
}

interface CatalogValue {
  categories: Category[];
  settings: PublicSettings;
  loading: boolean;
  reload: () => Promise<void>;
  categoryBySlug: (slug: string) => Category | undefined;
}

const CatalogContext = createContext<CatalogValue | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<PublicSettings>({});
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const [cats, setts] = await Promise.all([
        api.get<{ categories: Category[] }>('/categories'),
        api.get<{ settings: PublicSettings }>('/settings/public').catch(() => ({ settings: {} })),
      ]);
      setCategories(cats.categories);
      setSettings(setts.settings);
    } catch (error) {
      console.warn('catalog load failed', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const categoryBySlug = useCallback((slug: string) => categories.find((c) => c.slug === slug), [categories]);

  const value = useMemo(
    () => ({ categories, settings, loading, reload, categoryBySlug }),
    [categories, settings, loading, reload, categoryBySlug],
  );
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be used inside CatalogProvider');
  return ctx;
}
