// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { CartProvider, useCart } from '../web/src/lib/cart';

const wrapper = ({ children }: { children: ReactNode }) => <CartProvider>{children}</CartProvider>;

beforeEach(() => localStorage.clear());

describe('local cart', () => {
  it('adds, de-duplicates and removes products', () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    expect(result.current.count).toBe(0);

    act(() => result.current.add('prd_1'));
    act(() => result.current.add('prd_2'));
    act(() => result.current.add('prd_1'));
    expect(result.current.count).toBe(2);
    expect(result.current.has('prd_1')).toBe(true);
    expect(JSON.parse(localStorage.getItem('souq_cart_v1') ?? '[]')).toHaveLength(2);

    act(() => result.current.remove('prd_1'));
    expect(result.current.has('prd_1')).toBe(false);
    expect(result.current.count).toBe(1);
  });

  it('clears the cart and survives a remount', () => {
    const first = renderHook(() => useCart(), { wrapper });
    act(() => first.result.current.add('prd_3'));
    first.unmount();

    const second = renderHook(() => useCart(), { wrapper });
    expect(second.result.current.has('prd_3')).toBe(true);
    act(() => second.result.current.clear());
    expect(second.result.current.count).toBe(0);
    expect(localStorage.getItem('souq_cart_v1')).toBe('[]');
  });
});
