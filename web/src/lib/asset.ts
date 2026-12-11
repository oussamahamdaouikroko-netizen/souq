/**
 * Asset helpers.
 *
 * The app ships in two shapes:
 *  - Cloudflare Worker / Node server at the domain root  → BASE_URL = '/'
 *  - GitHub Pages project site at /souq/                 → BASE_URL = '/souq/'
 * Bundled media (web/public/media) must follow BASE_URL, while runtime uploads
 * live on the API origin.
 */
const RAW_API_ORIGIN = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
export const API_ORIGIN = RAW_API_ORIGIN;

export function asset(path: string): string {
  if (!path) return path;
  if (/^(https?:)?\/\//.test(path) || path.startsWith('data:') || path.startsWith('blob:')) return path;
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}/${path.replace(/^\//, '')}`;
}

/** Resolves a media URL returned by the API for the current hosting shape. */
export function mediaUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (/^(https?:)?\/\//.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return url;
  if (url.startsWith('/api/uploads/')) return API_ORIGIN ? `${API_ORIGIN}${url}` : url;
  return asset(url);
}

/** Rewrites relative media URLs anywhere inside an API payload. */
export function rewriteMediaUrls<T>(value: T): T {
  if (typeof value === 'string') return (value.startsWith('/media/') || value.startsWith('/api/uploads/') ? mediaUrl(value) : value) as unknown as T;
  if (Array.isArray(value)) return value.map((item) => rewriteMediaUrls(item)) as unknown as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) out[key] = rewriteMediaUrls(item);
    return out as T;
  }
  return value;
}

/**
 * True for the static GitHub Pages build without a configured API origin.
 * Requests are then served by the in-browser local layer (IndexedDB) and the
 * UI labels itself as a local demo.
 */
export const STATIC_PREVIEW: boolean =
  import.meta.env.VITE_LOCAL_MODE === '1' ||
  (import.meta.env.PROD && !RAW_API_ORIGIN && import.meta.env.BASE_URL !== '/');
