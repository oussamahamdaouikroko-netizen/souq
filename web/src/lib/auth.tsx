import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiError, type CurrentUser } from './api';
import { useI18n } from './i18n';

interface AuthValue {
  user: CurrentUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<CurrentUser>;
  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    becomeSeller?: boolean;
    acceptTerms: boolean;
    locale?: string;
  }) => Promise<CurrentUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<CurrentUser | null>;
  patchUser: (patch: Partial<CurrentUser>) => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const { locale } = useI18n();

  const refresh = useCallback(async () => {
    try {
      const data = await api.get<{ user: CurrentUser | null }>('/auth/me');
      setUser(data.user);
      return data.user;
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) {
        // network issues shouldn't sign the user out silently
        console.warn('session refresh failed', error);
      }
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api.post<{ user: CurrentUser }>('/auth/login', { email, password });
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(
    async (payload: {
      email: string;
      password: string;
      fullName: string;
      phone?: string;
      becomeSeller?: boolean;
      acceptTerms: boolean;
      locale?: string;
    }) => {
      const data = await api.post<{ user: CurrentUser }>('/auth/register', { ...payload, locale: payload.locale ?? locale });
      setUser(data.user);
      return data.user;
    },
    [locale],
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
    }
  }, []);

  const patchUser = useCallback((patch: Partial<CurrentUser>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const value = useMemo<AuthValue>(
    () => ({ user, loading, login, register, logout, refresh, patchUser }),
    [user, loading, login, register, logout, refresh, patchUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
