import type { Context } from 'hono';
import type { D1DatabaseLike } from './db';

export interface StorageDriver {
  put(key: string, data: ArrayBuffer, contentType: string): Promise<void>;
  get?(key: string): Promise<{ data: ArrayBuffer; contentType: string } | null>;
  delete?(key: string): Promise<void>;
}

export interface AppConfig {
  appOrigin: string;
  isProduction: boolean;
  sessionDays: number;
  allowDevReset: boolean;
}

export interface AppDeps {
  db: D1DatabaseLike;
  storage: StorageDriver;
  config: AppConfig;
}

export interface AuthUser {
  id: string;
  email: string;
  role: 'user' | 'admin';
  isSeller: boolean;
  status: 'active' | 'suspended';
  fullName: string;
  avatarUrl: string | null;
  locale: string;
  storeId: string | null;
  storeSlug: string | null;
}

export type HonoEnv = {
  Variables: {
    deps: AppDeps;
    user: AuthUser | null;
    ip: string;
  };
};

export type AppContext = Context<HonoEnv>;

export function deps(c: AppContext): AppDeps {
  return c.get('deps');
}

export function currentUser(c: AppContext): AuthUser | null {
  return c.get('user');
}

export function clientIp(c: AppContext): string {
  return (
    c.req.header('cf-connecting-ip') ||
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    c.req.header('x-real-ip') ||
    '127.0.0.1'
  );
}
