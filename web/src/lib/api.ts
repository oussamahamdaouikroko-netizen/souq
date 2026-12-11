/** Typed fetch client for the SOUQ API. */

import { STATIC_PREVIEW, rewriteMediaUrls } from './asset';
import { demoGet } from './demo-api';

export { ApiError } from './api-error';
import { ApiError } from './api-error';

type Query = Record<string, string | number | boolean | undefined | null>;

function withQuery(path: string, query?: Query): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '' || value === false) continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
const API_BASE = `${API_ORIGIN}/api`;

function withBase(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  if (path === API_BASE || path.startsWith(`${API_BASE}/`)) return path;
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

async function request<T>(method: string, path: string, body?: unknown, query?: Query): Promise<T> {
  const init: RequestInit = {
    method,
    credentials: 'include',
    headers: { 'X-Requested-With': 'souq-web' },
  };
  if (body !== undefined) {
    if (body instanceof FormData) {
      init.body = body;
    } else {
      init.headers = { ...init.headers, 'Content-Type': 'application/json' };
      init.body = JSON.stringify(body);
    }
  }
  let response: Response;
  if (STATIC_PREVIEW && method !== 'GET') {
    throw new ApiError(503, 'Aperçu statique : cette action nécessite l’API SOUQ (non déployée sur GitHub Pages).');
  }
  let target = withQuery(withBase(path), query);
  if (STATIC_PREVIEW && method === 'GET') {
    return demoGet<T>(path, query ?? {});
  }
  try {
    response = await fetch(target, init);
  } catch {
    throw new ApiError(0, 'Network error');
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  let payload: any = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { error: text };
    }
  }
  if (!response.ok) {
    throw new ApiError(response.status, payload?.error ?? `Request failed (${response.status})`, payload?.details);
  }
  return rewriteMediaUrls(payload as T);
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, undefined, query),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};

/* ------------------------------------------------------------------ types */

export interface CategoryName {
  en: string;
  fr: string;
  ar: string;
}

export interface Subcategory {
  id: string;
  categoryId: string;
  slug: string;
  name: CategoryName;
  sortOrder: number;
  isActive?: boolean;
  productCount?: number;
}

export interface Category {
  id: string;
  slug: string;
  name: CategoryName;
  icon?: string | null;
  imageUrl?: string | null;
  sortOrder: number;
  isActive?: boolean;
  productCount: number;
  subcategories: Subcategory[];
}

export interface ProductImage {
  url: string;
  alt?: string | null;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  description: string;
  price: number;
  isNegotiable: boolean;
  condition: string;
  brand: string | null;
  city: string;
  wilaya: string;
  status: string;
  isFeatured: boolean;
  isDemo: boolean;
  viewCount: number;
  favoriteCount: number;
  contactPreference: string;
  publishedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  category: { id: string; slug: string; name: CategoryName };
  subcategory: { id: string; slug: string; name: CategoryName } | null;
  seller: {
    id: string;
    name: string;
    avatar: string | null;
    storeSlug: string | null;
    storeName: string | null;
    rating: number;
    ratingCount: number;
    verified: boolean;
    city: string | null;
    phone?: string | null;
    joinedAt?: string | null;
    activeListings?: number;
    reviewCount?: number;
  };
  primaryImage: string | null;
  images: ProductImage[];
  isFavorite: boolean;
  reviews?: { average: number; count: number };
  canEdit?: boolean;
  categoryId?: string;
  subcategoryId?: string | null;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CurrentUser {
  id: string;
  email: string;
  role: 'user' | 'admin';
  isSeller: boolean;
  fullName: string;
  avatarUrl: string | null;
  locale: string;
  store: Store | null;
  profile: {
    phone: string | null;
    bio: string | null;
    city: string | null;
    wilaya: string | null;
    address: string | null;
    locale: string | null;
  } | null;
  counts: {
    favorites: number;
    unreadConversations: number;
    unreadNotifications: number;
    purchases: number;
    listings: number;
  };
}

export interface Store {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  city: string | null;
  wilaya: string | null;
  phone: string | null;
  email: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  responseTime: string | null;
  verified: boolean;
  rating: number;
  ratingCount: number;
  ownerName?: string | null;
  joinedAt?: string | null;
  isOwner?: boolean;
  activeListings?: number;
  soldCount?: number;
  stats?: { active: number; sold: number; reviews: number };
}

export interface Review {
  id: string;
  rating: number;
  comment: string | null;
  sellerResponse: string | null;
  createdAt: string;
  buyerName?: string | null;
  product?: { title: string | null; slug: string | null; image?: string | null } | null;
  status?: string;
}

export interface OrderItem {
  id: string;
  productId: string | null;
  slug: string | null;
  title: string;
  price: number;
  quantity: number;
  image: string | null;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotal: number;
  shipping: number;
  total: number;
  createdAt: string;
  updatedAt: string;
  delivery: { name: string; phone: string; address: string; city: string };
  notes: string | null;
  buyerId: string;
  sellerId: string;
  buyer: { name: string; phone: string | null; email: string };
  seller: { name: string; storeSlug: string | null; storeName: string | null; phone: string | null; email: string };
  items: OrderItem[];
}

export interface ConversationSummary {
  id: string;
  role: 'buyer' | 'seller';
  unread: number;
  lastMessageAt: string | null;
  counterpart: { name: string | null; id: string };
  product: { id: string; title: string; slug: string; image: string | null; price: number; status: string };
  lastMessage: string | null;
}

export interface Message {
  id: string;
  body: string;
  senderName: string | null;
  isMine: boolean;
  createdAt: string;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}
