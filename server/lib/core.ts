/** Shared primitives: ids, dates, slugs, HTTP helpers. */
import { HTTPException } from 'hono/http-exception';

export const nowIso = () => new Date().toISOString();
export const addDays = (days: number, from = new Date()) =>
  new Date(from.getTime() + days * 86_400_000).toISOString();

export const newId = (prefix = '') =>
  (prefix ? `${prefix}_` : '') + crypto.randomUUID().replace(/-/g, '');

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function badRequest(message: string, details?: unknown): never {
  throw new HTTPException(400, { message, res: jsonError(message, 400, details) });
}

export function jsonError(message: string, status = 400, details?: unknown) {
  return new Response(JSON.stringify({ error: message, details }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function pageParams(url: URL, defaultLimit = 24) {
  const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
  const limit = Math.min(60, Math.max(1, Number(url.searchParams.get('limit') ?? defaultLimit) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}

/** Safe JSON parse with fallback. */
export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function formatMoneyDzd(amount: number): string {
  return `${new Intl.NumberFormat('fr-DZ', { maximumFractionDigits: 0 }).format(amount)} DA`;
}

export function normalizeMsisdn(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, '');
  if (!/^(\+213|0)[5-7]\d{8}$/.test(digits)) return null;
  return digits;
}

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (m) => `\\${m}`);
}
