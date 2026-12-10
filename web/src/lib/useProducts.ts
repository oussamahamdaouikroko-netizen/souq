import { useEffect, useState } from 'react';
import { api, type Pagination, type Product } from './api';

export interface ProductQuery {
  q?: string;
  category?: string;
  subcategory?: string;
  condition?: string;
  minPrice?: string;
  maxPrice?: string;
  wilaya?: string;
  negotiable?: string;
  sort?: string;
  page?: number;
  limit?: number;
  featured?: string;
  store?: string;
  seller?: string;
}

export function useProducts(query: ProductQuery) {
  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 24, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify(query);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .get<{ products: Product[]; pagination: Pagination }>('/products', query as Record<string, string | number>)
      .then((data) => {
        if (cancelled) return;
        setProducts(data.products);
        setPagination(data.pagination);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load listings');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { products, pagination, loading, error };
}
