import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

/** Shopping cart persisted in localStorage; checkout uses the local order API. */
export interface CartLine {
  productId: string;
  addedAt: string;
}

interface CartValue {
  items: CartLine[];
  count: number;
  has: (productId: string) => boolean;
  add: (productId: string) => void;
  remove: (productId: string) => void;
  clear: () => void;
}

const STORAGE_KEY = 'souq_cart_v1';
const CartContext = createContext<CartValue | null>(null);

function readCart(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartLine[];
    return Array.isArray(parsed) ? parsed.filter((line) => line && typeof line.productId === 'string') : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartLine[]>(readCart);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* private mode */
    }
  }, [items]);

  const add = useCallback((productId: string) => {
    setItems((prev) => (prev.some((line) => line.productId === productId) ? prev : [...prev, { productId, addedAt: new Date().toISOString() }]));
  }, []);
  const remove = useCallback((productId: string) => setItems((prev) => prev.filter((line) => line.productId !== productId)), []);
  const clear = useCallback(() => setItems([]), []);
  const has = useCallback((productId: string) => items.some((line) => line.productId === productId), [items]);

  const value = useMemo(() => ({ items, count: items.length, has, add, remove, clear }), [items, has, add, remove, clear]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
