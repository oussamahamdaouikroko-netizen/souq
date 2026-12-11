/**
 * Browser-only implementation of the SOUQ API used by the GitHub Pages build.
 *
 * It mirrors the HTTP routes the React app calls and stores everything in
 * IndexedDB. It is a *local demo*, not a production backend: no request leaves
 * the browser, there is no email delivery, no payment capture and no identity
 * verification. The UI states this explicitly.
 */
import { ApiError } from '../api-error';
import { clearSession, hashPassword, passwordIssues, randomToken, readSession, verifyPassword, writeSession } from './auth';
import { deleteRecord, getAll, putRecord, putMany, seedDatabase } from './db';

type Row = Record<string, any>;
type Query = Record<string, string | number | boolean | undefined | null>;

interface Snapshot {
  users: Row[];
  profiles: Row[];
  stores: Row[];
  categories: Row[];
  subcategories: Row[];
  products: Row[];
  images: Row[];
  views: Row[];
  favorites: Row[];
  orders: Row[];
  orderItems: Row[];
  conversations: Row[];
  messages: Row[];
  reviews: Row[];
  reports: Row[];
  notifications: Row[];
  contacts: Row[];
  newsletter: Row[];
  settings: Row[];
  logs: Row[];
  resets: Row[];
}

interface Ctx {
  s: Snapshot;
  user: Row | null;
  sessionUserId: string | null;
}

function fail(status: number, message: string): never {
  throw new ApiError(status, message);
}

const nowIso = () => new Date().toISOString();
const newId = (prefix: string) => `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 18)}`;
const num = (value: unknown): number | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};
const asString = (value: unknown) => (typeof value === 'string' ? value : '');

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

let ready: Promise<void> | null = null;
async function ensureReady() {
  if (!ready) {
    ready = seedDatabase().catch((error) => {
      ready = null;
      throw error;
    });
  }
  await ready;
}

async function loadSnapshot(): Promise<Snapshot> {
  const [
    users,
    profiles,
    stores,
    categories,
    subcategories,
    products,
    images,
    views,
    favorites,
    orders,
    orderItems,
    conversations,
    messages,
    reviews,
    reports,
    notifications,
    contacts,
    newsletter,
    settings,
    logs,
    resets,
  ] = await Promise.all([
    getAll<Row>('users'),
    getAll<Row>('user_profiles'),
    getAll<Row>('seller_stores'),
    getAll<Row>('categories'),
    getAll<Row>('subcategories'),
    getAll<Row>('products'),
    getAll<Row>('product_images'),
    getAll<Row>('product_views'),
    getAll<Row>('favorites'),
    getAll<Row>('orders'),
    getAll<Row>('order_items'),
    getAll<Row>('conversations'),
    getAll<Row>('messages'),
    getAll<Row>('reviews'),
    getAll<Row>('reports'),
    getAll<Row>('notifications'),
    getAll<Row>('contact_messages'),
    getAll<Row>('newsletter_subscribers'),
    getAll<Row>('site_settings'),
    getAll<Row>('admin_logs'),
    getAll<Row>('password_resets'),
  ]);
  return {
    users,
    profiles,
    stores,
    categories,
    subcategories,
    products,
    images,
    views,
    favorites,
    orders,
    orderItems,
    conversations,
    messages,
    reviews,
    reports,
    notifications,
    contacts,
    newsletter,
    settings,
    logs,
    resets,
  };
}

async function context(): Promise<Ctx> {
  await ensureReady();
  const s = await loadSnapshot();
  const session = readSession();
  const user = session ? s.users.find((row) => row.id === session.userId && !row.deleted_at) ?? null : null;
  if (user?.status === 'suspended') return { s, user: null, sessionUserId: null };
  return { s, user, sessionUserId: user?.id ?? null };
}

function requireUser(ctx: Ctx): Row {
  if (!ctx.user) fail(401, 'Connexion requise pour cette action.');
  return ctx.user;
}

function requireAdmin(ctx: Ctx): Row {
  const user = requireUser(ctx);
  if (user.role !== 'admin') fail(403, 'Accès administrateur requis.');
  return user;
}

function requireSeller(ctx: Ctx): Row {
  const user = requireUser(ctx);
  if (!user.is_seller && user.role !== 'admin') fail(403, 'Compte vendeur requis.');
  return user;
}

const profileOf = (s: Snapshot, userId: string) => s.profiles.find((p) => p.user_id === userId);
const storeOf = (s: Snapshot, userId: string) => s.stores.find((st) => st.user_id === userId && !st.deleted_at);
const userById = (s: Snapshot, id: string) => s.users.find((u) => u.id === id);
const categoryById = (s: Snapshot, id: string) => s.categories.find((c) => c.id === id);
const subcategoryById = (s: Snapshot, id: string) => s.subcategories.find((c) => c.id === id);
const imagesOf = (s: Snapshot, productId: string) =>
  s.images.filter((img) => img.product_id === productId).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
const isFavorite = (s: Snapshot, userId: string | null, productId: string) =>
  Boolean(userId && s.favorites.some((f) => f.user_id === userId && f.product_id === productId));

function nameOf(s: Snapshot, userId: string): string {
  return profileOf(s, userId)?.full_name ?? userById(s, userId)?.email?.split('@')[0] ?? 'Membre SOUQ';
}

function storePayload(s: Snapshot, store: Row, withStats = false) {
  const active = s.products.filter((p) => p.store_id === store.id && p.status === 'active' && !p.deleted_at).length;
  const sold = s.products.filter((p) => p.store_id === store.id && p.status === 'sold' && !p.deleted_at).length;
  const base: Row = {
    id: store.id,
    slug: store.slug,
    name: store.name,
    description: store.description,
    city: store.city,
    wilaya: store.wilaya,
    phone: store.phone,
    email: store.email,
    logoUrl: store.logo_url,
    coverUrl: store.cover_url,
    responseTime: store.response_time,
    verified: store.is_verified === 1,
    rating: Number(store.rating_avg ?? 0),
    ratingCount: Number(store.rating_count ?? 0),
    ownerName: nameOf(s, store.user_id),
    joinedAt: store.created_at,
    activeListings: active,
    soldCount: sold,
  };
  if (withStats) base.stats = { active, sold, reviews: s.reviews.filter((r) => r.seller_id === store.user_id && r.status === 'published').length };
  return base;
}

function currentUserPayload(s: Snapshot, user: Row) {
  const store = storeOf(s, user.id);
  const profile = profileOf(s, user.id);
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    isSeller: user.is_seller === 1,
    fullName: profile?.full_name ?? user.email,
    avatarUrl: profile?.avatar_url ?? null,
    locale: profile?.locale ?? 'fr',
    store: store ? storePayload(s, store) : null,
    profile: profile
      ? {
          phone: profile.phone,
          bio: profile.bio,
          city: profile.city,
          wilaya: profile.wilaya,
          address: profile.address,
          locale: profile.locale,
        }
      : null,
    counts: {
      favorites: s.favorites.filter((f) => f.user_id === user.id).length,
      unreadConversations: s.conversations.filter(
        (c) => (c.buyer_id === user.id ? c.buyer_unread : c.seller_id === user.id ? c.seller_unread : 0) > 0,
      ).length,
      unreadNotifications: s.notifications.filter((n) => n.user_id === user.id && n.is_read === 0).length,
      purchases: s.orders.filter((o) => o.buyer_id === user.id).length,
      listings: s.products.filter((p) => p.seller_id === user.id && !p.deleted_at).length,
    },
  };
}

function reviewStats(s: Snapshot, productId: string) {
  const rows = s.reviews.filter((r) => r.product_id === productId && r.status === 'published');
  return {
    count: rows.length,
    average: rows.length ? Number((rows.reduce((sum, r) => sum + Number(r.rating), 0) / rows.length).toFixed(1)) : 0,
  };
}

function productPayload(s: Snapshot, product: Row, viewerId: string | null) {
  const category = categoryById(s, product.category_id);
  const subcategory = subcategoryById(s, product.subcategory_id);
  const store = s.stores.find((st) => st.id === product.store_id) ?? storeOf(s, product.seller_id);
  const sellerProfile = profileOf(s, product.seller_id);
  const images = imagesOf(s, product.id).map((img) => ({ url: img.url, alt: img.alt }));
  const stats = reviewStats(s, product.id);
  const seller = {
    id: product.seller_id,
    name: sellerProfile?.full_name ?? 'Vendeur',
    avatar: sellerProfile?.avatar_url ?? null,
    storeSlug: store?.slug ?? null,
    storeName: store?.name ?? null,
    rating: Number(store?.rating_avg ?? 0),
    ratingCount: Number(store?.rating_count ?? 0),
    verified: store?.is_verified === 1,
    city: store?.city ?? product.city,
    joinedAt: userById(s, product.seller_id)?.created_at ?? null,
    activeListings: s.products.filter((p) => p.seller_id === product.seller_id && p.status === 'active' && !p.deleted_at).length,
    reviewCount: s.reviews.filter((r) => r.seller_id === product.seller_id && r.status === 'published').length,
    phone: null as string | null,
  };
  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    description: product.description,
    price: Number(product.price_dzd),
    isNegotiable: product.is_negotiable === 1,
    condition: product.condition,
    brand: product.brand,
    city: product.city,
    wilaya: product.wilaya,
    status: product.status,
    isFeatured: product.is_featured === 1,
    isDemo: product.is_demo === 1,
    viewCount: Number(product.view_count ?? 0),
    favoriteCount: Number(product.favorite_count ?? 0),
    contactPreference: product.contact_preference,
    publishedAt: product.published_at,
    expiresAt: product.expires_at,
    createdAt: product.created_at,
    updatedAt: product.updated_at,
    category: category
      ? { id: category.id, slug: category.slug, name: { en: category.name_en, fr: category.name_fr, ar: category.name_ar } }
      : { id: '', slug: '', name: { en: '', fr: '', ar: '' } },
    subcategory: subcategory
      ? { id: subcategory.id, slug: subcategory.slug, name: { en: subcategory.name_en, fr: subcategory.name_fr, ar: subcategory.name_ar } }
      : null,
    seller,
    primaryImage: images[0]?.url ?? null,
    images,
    isFavorite: isFavorite(s, viewerId, product.id),
    reviews: stats,
    canEdit: Boolean(viewerId && (viewerId === product.seller_id || userById(s, viewerId)?.role === 'admin')),
    categoryId: product.category_id,
    subcategoryId: product.subcategory_id ?? null,
  };
}

function categoryPayload(s: Snapshot, category: Row, withCounts = true) {
  const subs = s.subcategories.filter((sub) => sub.category_id === category.id && sub.is_active === 1);
  return {
    id: category.id,
    slug: category.slug,
    name: { en: category.name_en, fr: category.name_fr, ar: category.name_ar },
    icon: category.icon,
    imageUrl: category.image_url,
    sortOrder: category.sort_order,
    isActive: category.is_active === 1,
    productCount: withCounts ? s.products.filter((p) => p.category_id === category.id && p.status === 'active' && !p.deleted_at).length : 0,
    subcategories: subs
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((sub) => ({
        id: sub.id,
        categoryId: sub.category_id,
        slug: sub.slug,
        name: { en: sub.name_en, fr: sub.name_fr, ar: sub.name_ar },
        sortOrder: sub.sort_order,
        isActive: sub.is_active === 1,
      })),
  };
}

/* ------------------------------------------------------------------ products */

function matchesTerms(product: Row, s: Snapshot, terms: string[]) {
  if (!terms.length) return true;
  const category = categoryById(s, product.category_id);
  const haystack = [
    product.title,
    product.description,
    product.brand,
    category?.name_en,
    category?.name_fr,
    category?.name_ar,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

function listProducts(s: Snapshot, query: Query, viewerId: string | null, forcedSeller?: string) {
  const conditions = asString(query.condition ?? query.conditions)
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const terms = asString(query.q).toLowerCase().split(/\s+/).filter(Boolean);
  const minPrice = num(query.minPrice);
  const maxPrice = num(query.maxPrice);
  const categorySlug = asString(query.category);
  const subcategorySlug = asString(query.subcategory);
  const city = asString(query.city);
  const wilaya = asString(query.wilaya);
  const seller = forcedSeller ?? asString(query.seller);
  const storeSlug = asString(query.store);
  const featured = query.featured === '1' || query.featured === true;
  const negotiable = query.negotiable === '1' || query.negotiable === true;
  const status = forcedSeller ? asString(query.status) : 'active';

  const filtered = s.products.filter((p) => {
    if (p.deleted_at) return false;
    if (status && p.status !== status) return false;
    if (!status && !forcedSeller && p.status !== 'active') return false;
    const cat = categoryById(s, p.category_id);
    const store = s.stores.find((st) => st.id === p.store_id);
    if (categorySlug && cat?.slug !== categorySlug) return false;
    if (subcategorySlug && subcategoryById(s, p.subcategory_id)?.slug !== subcategorySlug) return false;
    if (conditions.length && !conditions.includes(p.condition)) return false;
    if (minPrice !== undefined && Number(p.price_dzd) < minPrice) return false;
    if (maxPrice !== undefined && Number(p.price_dzd) > maxPrice) return false;
    if (city && p.city !== city) return false;
    if (wilaya && p.wilaya !== wilaya) return false;
    if (seller && p.seller_id !== seller) return false;
    if (storeSlug && store?.slug !== storeSlug) return false;
    if (featured && p.is_featured !== 1) return false;
    if (negotiable && p.is_negotiable !== 1) return false;
    return matchesTerms(p, s, terms);
  });

  const sort = asString(query.sort) || 'newest';
  const sorted = [...filtered].sort((a, b) => {
    switch (sort) {
      case 'price_asc':
        return Number(a.price_dzd) - Number(b.price_dzd);
      case 'price_desc':
        return Number(b.price_dzd) - Number(a.price_dzd);
      case 'popular':
        return Number(b.view_count) + Number(b.favorite_count) * 4 - (Number(a.view_count) + Number(a.favorite_count) * 4);
      case 'rating':
        return Number(s.stores.find((st) => st.id === b.store_id)?.rating_avg ?? 0) - Number(s.stores.find((st) => st.id === a.store_id)?.rating_avg ?? 0);
      case 'oldest':
        return String(a.published_at ?? a.created_at).localeCompare(String(b.published_at ?? b.created_at));
      default:
        return String(b.published_at ?? b.created_at).localeCompare(String(a.published_at ?? a.created_at));
    }
  });

  const limit = Math.min(60, Math.max(1, num(query.limit) ?? 24));
  const page = Math.max(1, num(query.page) ?? 1);
  const total = sorted.length;
  return {
    products: sorted.slice((page - 1) * limit, page * limit).map((p) => productPayload(s, p, viewerId)),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

function productDetail(s: Snapshot, key: string, viewerId: string | null) {
  const product = s.products.find((p) => !p.deleted_at && (p.slug === key || p.id === key));
  if (!product) fail(404, 'Annonce introuvable');
  if (product.status !== 'active' && viewerId !== product.seller_id && userById(s, viewerId ?? '')?.role !== 'admin') {
    fail(404, 'Annonce introuvable');
  }
  const payload = productPayload(s, product, viewerId);
  if (viewerId && viewerId !== product.seller_id && product.contact_preference !== 'chat') {
    const buyerProfile = profileOf(s, viewerId);
    const sellerProfile = profileOf(s, product.seller_id);
    payload.seller.phone =
      buyerProfile && sellerProfile ? sellerProfile.phone ?? storeOf(s, product.seller_id)?.phone ?? null : null;
  }
  return payload;
}

/* ------------------------------------------------------------------ auth */

async function register(ctx: Ctx, body: Row) {
  const email = asString(body.email).trim().toLowerCase();
  const fullName = asString(body.fullName).trim();
  const password = asString(body.password);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail(422, 'Adresse e-mail invalide.');
  if (fullName.length < 2) fail(422, 'Nom complet requis.');
  if (ctx.s.users.some((u) => String(u.email).toLowerCase() === email && !u.deleted_at)) {
    fail(409, 'Un compte existe déjà avec cette adresse e-mail.');
  }
  const issues = passwordIssues(password);
  if (issues.length) fail(422, `Mot de passe trop faible : ${issues.join(', ')}.`);
  if (!body.acceptTerms) fail(422, 'Vous devez accepter les conditions.');

  const now = nowIso();
  const user: Row = {
    id: newId('usr'),
    email,
    password_hash: await hashPassword(password),
    role: 'user',
    is_seller: body.becomeSeller ? 1 : 0,
    status: 'active',
    email_verified: 0,
    last_login_at: now,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
  await putRecord('users', user);
  const profile: Row = {
    user_id: user.id,
    full_name: fullName,
    phone: body.phone ?? null,
    avatar_url: null,
    bio: null,
    city: null,
    wilaya: null,
    address: null,
    locale: body.locale ?? 'fr',
    created_at: now,
    updated_at: now,
  };
  await putRecord('user_profiles', profile);

  let store: Row | null = null;
  if (body.becomeSeller) {
    let slug = slugify(fullName) || 'boutique';
    if (ctx.s.stores.some((st) => st.slug === slug)) slug = `${slug}-${user.id.slice(-4)}`;
    store = {
      id: newId('str'),
      user_id: user.id,
      slug,
      name: `Boutique de ${fullName}`,
      description: null,
      logo_url: null,
      cover_url: null,
      city: null,
      wilaya: null,
      phone: body.phone ?? null,
      email,
      response_time: '24h',
      is_verified: 0,
      rating_avg: 0,
      rating_count: 0,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    };
    await putRecord('seller_stores', store);
  }

  await notify(ctx.s, user.id, 'welcome', 'Bienvenue sur SOUQ', 'Complétez votre profil et commencez à explorer la marketplace.', '/account/settings');
  const token = randomToken();
  writeSession({ token, userId: user.id });
  ctx.user = user;
  return { user: currentUserPayload({ ...ctx.s, users: [...ctx.s.users, user], profiles: [...ctx.s.profiles, profile], stores: store ? [...ctx.s.stores, store] : ctx.s.stores }, user), token };
}

async function login(ctx: Ctx, body: Row) {
  const email = asString(body.email).trim().toLowerCase();
  const password = asString(body.password);
  const user = ctx.s.users.find((u) => String(u.email).toLowerCase() === email && !u.deleted_at);
  const valid = user ? await verifyPassword(password, String(user.password_hash)) : false;
  if (!user || !valid) fail(401, 'E-mail ou mot de passe incorrect.');
  if (user.status === 'suspended') fail(403, 'Ce compte est suspendu.');
  user.last_login_at = nowIso();
  await putRecord('users', user);
  const token = randomToken();
  writeSession({ token, userId: user.id });
  ctx.user = user;
  return { user: currentUserPayload(ctx.s, user), token };
}

async function notify(s: Snapshot, userId: string, type: string, title: string, body: string | null, link: string | null) {
  const row: Row = {
    id: newId('ntf'),
    user_id: userId,
    type,
    title,
    body,
    link,
    is_read: 0,
    created_at: nowIso(),
  };
  s.notifications.push(row);
  await putRecord('notifications', row);
}

/* ------------------------------------------------------------------ listings CRUD */

async function ensureStore(ctx: Ctx, user: Row): Promise<Row> {
  const existing = storeOf(ctx.s, user.id);
  if (existing) return existing;
  const now = nowIso();
  let slug = slugify(nameOf(ctx.s, user.id)) || `boutique-${user.id.slice(-4)}`;
  if (ctx.s.stores.some((st) => st.slug === slug)) slug = `${slug}-${user.id.slice(-4)}`;
  const store: Row = {
    id: newId('str'),
    user_id: user.id,
    slug,
    name: `${nameOf(ctx.s, user.id)} — Boutique`,
    description: null,
    logo_url: null,
    cover_url: null,
    city: null,
    wilaya: null,
    phone: null,
    email: user.email,
    response_time: '24h',
    is_verified: 0,
    rating_avg: 0,
    rating_count: 0,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
  await putRecord('seller_stores', store);
  user.is_seller = 1;
  await putRecord('users', user);
  ctx.s.stores.push(store);
  return store;
}

function validImageUrl(url: string) {
  return /^data:image\/(png|jpe?g|webp|gif);base64,/.test(url) || /^\/(api\/uploads|media)\/[a-zA-Z0-9/_\-.]+$/.test(url) || /^https?:\/\//.test(url);
}

async function createProduct(ctx: Ctx, body: Row, statusOverride?: string) {
  const user = requireUser(ctx);
  const title = asString(body.title).trim();
  const description = asString(body.description).trim();
  if (title.length < 5) fail(422, 'Titre trop court (5 caractères minimum).');
  if (description.length < 20) fail(422, 'Description trop courte (20 caractères minimum).');
  const category = ctx.s.categories.find((c) => c.id === body.categoryId && !c.deleted_at);
  if (!category) fail(422, 'Catégorie inconnue.');
  const subcategory = body.subcategoryId ? ctx.s.subcategories.find((sub) => sub.id === body.subcategoryId) : null;
  if (body.subcategoryId && (!subcategory || subcategory.category_id !== category.id)) fail(422, 'Sous-catégorie invalide.');
  const price = Number(body.price);
  if (!Number.isFinite(price) || price < 0) fail(422, 'Prix invalide.');
  const images = Array.isArray(body.images) ? body.images.slice(0, 8) : [];
  if (images.length === 0) fail(422, 'Au moins une photo est requise.');
  for (const image of images) {
    if (!image?.url || !validImageUrl(String(image.url))) fail(422, 'Format de photo non pris en charge.');
  }

  const store = await ensureStore(ctx, user);
  let slug = slugify(title) || 'annonce';
  if (ctx.s.products.some((p) => p.slug === slug)) slug = `${slug}-${newId('x').slice(-4).toLowerCase()}`;
  const now = nowIso();
  const status = statusOverride ?? (body.status === 'draft' ? 'draft' : 'active');
  const product: Row = {
    id: newId('prd'),
    slug,
    seller_id: user.id,
    store_id: store.id,
    category_id: category.id,
    subcategory_id: subcategory?.id ?? null,
    title,
    description,
    price_dzd: Math.floor(price),
    is_negotiable: body.isNegotiable ? 1 : 0,
    condition: body.condition ?? 'good',
    brand: body.brand ?? null,
    city: asString(body.city).trim(),
    wilaya: asString(body.wilaya).trim(),
    contact_preference: body.contactPreference ?? 'chat',
    status,
    is_featured: 0,
    is_demo: 0,
    view_count: 0,
    favorite_count: 0,
    published_at: status === 'draft' ? null : now,
    expires_at: status === 'draft' ? null : new Date(Date.now() + 30 * 86_400_000).toISOString(),
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
  await putRecord('products', product);
  const imageRows = images.map((image: Row, index: number) => ({
    id: newId('img'),
    product_id: product.id,
    url: String(image.url),
    alt: image.alt ?? title,
    sort_order: index,
    created_at: now,
  }));
  await putMany('product_images', imageRows);
  ctx.s.products.push(product);
  ctx.s.images.push(...imageRows);
  return productPayload(ctx.s, product, user.id);
}

async function updateProduct(ctx: Ctx, id: string, body: Row) {
  const user = requireUser(ctx);
  const product = ctx.s.products.find((p) => p.id === id && !p.deleted_at);
  if (!product) fail(404, 'Annonce introuvable');
  if (product.seller_id !== user.id && user.role !== 'admin') fail(403, 'Cette annonce appartient à un autre vendeur.');
  const now = nowIso();
  const fields = ['title', 'description', 'brand', 'city', 'wilaya', 'condition', 'contactPreference'] as const;
  for (const field of fields) {
    if (body[field] !== undefined) {
      const column = field === 'contactPreference' ? 'contact_preference' : field;
      product[column] = body[field];
    }
  }
  if (body.price !== undefined) product.price_dzd = Math.floor(Number(body.price));
  if (body.isNegotiable !== undefined) product.is_negotiable = body.isNegotiable ? 1 : 0;
  if (body.categoryId) product.category_id = body.categoryId;
  if (body.subcategoryId !== undefined) product.subcategory_id = body.subcategoryId || null;
  if (body.status === 'active' || body.status === 'draft') {
    product.status = body.status;
    if (body.status === 'active' && !product.published_at) product.published_at = now;
  }
  product.updated_at = now;

  if (Array.isArray(body.images)) {
    if (body.images.length === 0) fail(422, 'Au moins une photo est requise.');
    for (const image of body.images) {
      if (!image?.url || !validImageUrl(String(image.url))) fail(422, 'Format de photo non pris en charge.');
    }
    const old = ctx.s.images.filter((img) => img.product_id === product.id);
    for (const image of old) {
      await deleteRecord('product_images', image.id);
      ctx.s.images = ctx.s.images.filter((img) => img.id !== image.id);
    }
    const rows = body.images.slice(0, 8).map((image: Row, index: number) => ({
      id: newId('img'),
      product_id: product.id,
      url: String(image.url),
      alt: image.alt ?? product.title,
      sort_order: index,
      created_at: now,
    }));
    await putMany('product_images', rows);
    ctx.s.images.push(...rows);
  }
  await putRecord('products', product);
  return productPayload(ctx.s, product, user.id);
}

async function setProductStatus(ctx: Ctx, id: string, status: string) {
  const user = requireUser(ctx);
  const product = ctx.s.products.find((p) => p.id === id && !p.deleted_at);
  if (!product) fail(404, 'Annonce introuvable');
  if (product.seller_id !== user.id && user.role !== 'admin') fail(403, 'Action non autorisée.');
  if (!['active', 'paused', 'sold', 'expired', 'removed', 'draft'].includes(status)) fail(422, 'Statut invalide.');
  product.status = status;
  product.updated_at = nowIso();
  if (status === 'active' && !product.published_at) product.published_at = product.updated_at;
  await putRecord('products', product);
  return { ok: true };
}

async function renewProduct(ctx: Ctx, id: string) {
  const user = requireUser(ctx);
  const product = ctx.s.products.find((p) => p.id === id && !p.deleted_at);
  if (!product) fail(404, 'Annonce introuvable');
  if (product.seller_id !== user.id && user.role !== 'admin') fail(403, 'Action non autorisée.');
  product.status = 'active';
  product.updated_at = nowIso();
  product.expires_at = new Date(Date.now() + 30 * 86_400_000).toISOString();
  await putRecord('products', product);
  return { ok: true };
}

async function uploadFile(body: unknown): Promise<{ url: string }> {
  if (!(body instanceof FormData)) fail(422, 'Fichier manquant.');
  const file = body.get('file');
  if (!(file instanceof File)) fail(422, 'Fichier manquant.');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) fail(422, 'Formats acceptés : JPEG, PNG, WebP.');
  if (file.size > 8 * 1024 * 1024) fail(422, 'Image trop lourde (8 Mo maximum).');
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new ApiError(422, "Impossible de lire l'image."));
    reader.readAsDataURL(file);
  });
  return { url };
}

/* ------------------------------------------------------------------ favourites */

async function toggleFavorite(ctx: Ctx, productId: string, add: boolean) {
  const user = requireUser(ctx);
  const product = ctx.s.products.find((p) => p.id === productId && !p.deleted_at);
  if (!product) fail(404, 'Annonce introuvable');
  const existing = ctx.s.favorites.find((f) => f.user_id === user.id && f.product_id === productId);
  if (add && !existing) {
    const row = { user_id: user.id, product_id: productId, created_at: nowIso() };
    await putRecord('favorites', row);
    ctx.s.favorites.push(row);
  }
  if (!add && existing) {
    await deleteRecord('favorites', [user.id, productId]);
    ctx.s.favorites = ctx.s.favorites.filter((f) => !(f.user_id === user.id && f.product_id === productId));
  }
  product.favorite_count = ctx.s.favorites.filter((f) => f.product_id === productId).length;
  await putRecord('products', product);
  return { ok: true, isFavorite: add };
}

/* ------------------------------------------------------------------ conversations */

function conversationSummary(s: Snapshot, conversation: Row, user: Row) {
  const product = s.products.find((p) => p.id === conversation.product_id);
  const isBuyer = conversation.buyer_id === user.id;
  const otherId = isBuyer ? conversation.seller_id : conversation.buyer_id;
  const messages = s.messages.filter((m) => m.conversation_id === conversation.id && !m.deleted_at);
  const last = messages.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
  const image = product ? imagesOf(s, product.id)[0]?.url ?? null : null;
  return {
    id: conversation.id,
    role: isBuyer ? 'buyer' : 'seller',
    unread: Number(isBuyer ? conversation.buyer_unread : conversation.seller_unread),
    lastMessageAt: conversation.last_message_at,
    counterpart: { name: nameOf(s, otherId), id: otherId },
    product: product
      ? {
          id: product.id,
          title: product.title,
          slug: product.slug,
          image,
          price: Number(product.price_dzd),
          status: product.status,
        }
      : { id: '', title: 'Annonce supprimée', slug: '', image: null, price: 0, status: 'removed' },
    lastMessage: last?.body ?? null,
  };
}

function conversationThread(s: Snapshot, conversation: Row, user: Row) {
  const product = s.products.find((p) => p.id === conversation.product_id);
  const isBuyer = conversation.buyer_id === user.id;
  const otherId = isBuyer ? conversation.seller_id : conversation.buyer_id;
  const otherProfile = profileOf(s, otherId);
  return {
    conversation: {
      id: conversation.id,
      product: product
        ? {
            id: product.id,
            title: product.title,
            slug: product.slug,
            price: Number(product.price_dzd),
            status: product.status,
            image: imagesOf(s, product.id)[0]?.url ?? null,
          }
        : null,
      counterpart: {
        id: otherId,
        name: otherProfile?.full_name ?? 'Membre',
        avatar: otherProfile?.avatar_url ?? null,
        city: otherProfile?.city ?? null,
        wilaya: otherProfile?.wilaya ?? null,
      },
      messages: s.messages
        .filter((m) => m.conversation_id === conversation.id && !m.deleted_at)
        .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
        .map((m) => ({
          id: m.id,
          body: m.body,
          senderName: nameOf(s, m.sender_id),
          isMine: m.sender_id === user.id,
          createdAt: m.created_at,
        })),
    },
  };
}

async function startConversation(ctx: Ctx, body: Row) {
  const user = requireUser(ctx);
  const product = ctx.s.products.find((p) => p.id === body.productId && !p.deleted_at);
  if (!product) fail(404, 'Annonce introuvable');
  if (product.seller_id === user.id) fail(400, 'Vous ne pouvez pas vous écrire à propos de votre propre annonce.');
  const text = asString(body.body).trim();
  if (text.length < 1) fail(422, 'Message vide.');
  if (text.length > 2000) fail(422, 'Message trop long.');
  let conversation = ctx.s.conversations.find(
    (c) => c.product_id === product.id && c.buyer_id === user.id && c.seller_id === product.seller_id,
  );
  const now = nowIso();
  if (!conversation) {
    conversation = {
      id: newId('cnv'),
      product_id: product.id,
      buyer_id: user.id,
      seller_id: product.seller_id,
      buyer_unread: 0,
      seller_unread: 0,
      last_message_at: now,
      created_at: now,
    };
    await putRecord('conversations', conversation);
    ctx.s.conversations.push(conversation);
  }
  const message = {
    id: newId('msg'),
    conversation_id: conversation.id,
    sender_id: user.id,
    body: text,
    is_read: 0,
    created_at: now,
    deleted_at: null,
  };
  await putRecord('messages', message);
  ctx.s.messages.push(message);
  conversation.seller_unread = Number(conversation.seller_unread ?? 0) + 1;
  conversation.last_message_at = now;
  await putRecord('conversations', conversation);
  await notify(ctx.s, product.seller_id, 'message', 'Nouveau message sur votre annonce', `${nameOf(ctx.s, user.id)} : ${text.slice(0, 90)}`, `/seller/messages?c=${conversation.id}`);
  return { conversationId: conversation.id };
}

async function sendMessage(ctx: Ctx, conversationId: string, body: Row) {
  const user = requireUser(ctx);
  const conversation = ctx.s.conversations.find((c) => c.id === conversationId);
  if (!conversation) fail(404, 'Conversation introuvable');
  if (conversation.buyer_id !== user.id && conversation.seller_id !== user.id && user.role !== 'admin') fail(403, 'Vous ne participez pas à cette conversation.');
  const text = asString(body.body).trim();
  if (!text) fail(422, 'Message vide.');
  if (text.length > 2000) fail(422, 'Message trop long.');
  const now = nowIso();
  const message = { id: newId('msg'), conversation_id: conversation.id, sender_id: user.id, body: text, is_read: 0, created_at: now, deleted_at: null };
  await putRecord('messages', message);
  ctx.s.messages.push(message);
  const isBuyer = conversation.buyer_id === user.id;
  if (isBuyer) {
    conversation.seller_unread = Number(conversation.seller_unread ?? 0) + 1;
    conversation.buyer_unread = 0;
  } else {
    conversation.buyer_unread = Number(conversation.buyer_unread ?? 0) + 1;
    conversation.seller_unread = 0;
  }
  conversation.last_message_at = now;
  await putRecord('conversations', conversation);
  const otherId = isBuyer ? conversation.seller_id : conversation.buyer_id;
  await notify(ctx.s, otherId, 'message', 'Nouveau message', `${nameOf(ctx.s, user.id)} : ${text.slice(0, 90)}`, `/account/messages?c=${conversation.id}`);
  return { message: { id: message.id, body: text, isMine: true, createdAt: now } };
}

async function readConversation(ctx: Ctx, conversationId: string) {
  const user = requireUser(ctx);
  const conversation = ctx.s.conversations.find((c) => c.id === conversationId);
  if (!conversation) fail(404, 'Conversation introuvable');
  if (conversation.buyer_id !== user.id && conversation.seller_id !== user.id) fail(403, 'Accès refusé.');
  if (conversation.buyer_id === user.id) conversation.buyer_unread = 0;
  else conversation.seller_unread = 0;
  await putRecord('conversations', conversation);
  return conversationThread(ctx.s, conversation, user);
}

/* ------------------------------------------------------------------ orders */

function orderPayload(s: Snapshot, order: Row) {
  const buyerProfile = profileOf(s, order.buyer_id);
  const seller = userById(s, order.seller_id);
  const sellerProfile = profileOf(s, order.seller_id);
  const store = storeOf(s, order.seller_id);
  return {
    id: order.id,
    orderNumber: order.order_number,
    status: order.status,
    paymentMethod: order.payment_method,
    paymentStatus: order.payment_status,
    subtotal: Number(order.subtotal_dzd),
    shipping: Number(order.shipping_dzd),
    total: Number(order.total_dzd),
    createdAt: order.created_at,
    updatedAt: order.updated_at,
    delivery: { name: order.delivery_name, phone: order.delivery_phone, address: order.delivery_address, city: order.delivery_city },
    notes: order.notes,
    buyerId: order.buyer_id,
    sellerId: order.seller_id,
    buyer: { name: buyerProfile?.full_name ?? 'Acheteur', phone: buyerProfile?.phone ?? null, email: userById(s, order.buyer_id)?.email ?? '' },
    seller: {
      name: sellerProfile?.full_name ?? 'Vendeur',
      storeSlug: store?.slug ?? null,
      storeName: store?.name ?? null,
      phone: store?.phone ?? sellerProfile?.phone ?? null,
      email: seller?.email ?? '',
    },
    items: s.orderItems
      .filter((item) => item.order_id === order.id)
      .map((item) => ({
        id: item.id,
        productId: item.product_id,
        slug: s.products.find((p) => p.id === item.product_id)?.slug ?? null,
        title: item.title_snapshot,
        price: Number(item.price_dzd),
        quantity: Number(item.quantity),
        image: item.image_snapshot,
      })),
  };
}

async function createOrder(ctx: Ctx, body: Row) {
  const user = requireUser(ctx);
  const product = ctx.s.products.find((p) => p.id === body.productId && !p.deleted_at);
  if (!product) fail(404, 'Annonce introuvable.');
  if (product.seller_id === user.id) fail(400, 'Vous ne pouvez pas acheter votre propre annonce.');
  if (product.status !== 'active') fail(409, "Cette annonce n'est plus disponible.");
  const required = ['deliveryName', 'deliveryPhone', 'deliveryAddress', 'deliveryCity'];
  for (const field of required) if (!asString(body[field]).trim()) fail(422, 'Tous les champs de livraison sont requis.');
  const allowedPayments = ['cod', 'direct', 'baridimob', 'cib'];
  const paymentMethod = allowedPayments.includes(body.paymentMethod) ? body.paymentMethod : 'cod';
  const now = nowIso();
  const total = Number(product.price_dzd);
  const order: Row = {
    id: newId('ord'),
    order_number: `SQ-${now.slice(0, 7).replace('-', '')}-${crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`,
    buyer_id: user.id,
    seller_id: product.seller_id,
    status: 'pending',
    payment_method: paymentMethod,
    payment_status: 'unpaid',
    subtotal_dzd: total,
    shipping_dzd: 0,
    total_dzd: total,
    delivery_name: asString(body.deliveryName).trim(),
    delivery_phone: asString(body.deliveryPhone).trim(),
    delivery_address: asString(body.deliveryAddress).trim(),
    delivery_city: asString(body.deliveryCity).trim(),
    notes: body.notes ? asString(body.notes) : null,
    created_at: now,
    updated_at: now,
  };
  const item = {
    id: newId('oit'),
    order_id: order.id,
    product_id: product.id,
    title_snapshot: product.title,
    price_dzd: total,
    quantity: 1,
    image_snapshot: imagesOf(ctx.s, product.id)[0]?.url ?? null,
  };
  await putRecord('orders', order);
  await putRecord('order_items', item);
  ctx.s.orders.push(order);
  ctx.s.orderItems.push(item);
  product.status = 'sold';
  product.updated_at = now;
  await putRecord('products', product);
  await notify(ctx.s, product.seller_id, 'order', 'Nouvelle commande', `${nameOf(ctx.s, user.id)} a commandé « ${product.title} » — ${order.order_number}`, '/seller/orders');
  await notify(ctx.s, user.id, 'order', 'Commande enregistrée', `Votre commande ${order.order_number} est en attente de confirmation du vendeur.`, '/account/purchases');
  return orderPayload(ctx.s, order);
}

async function updateOrderStatus(ctx: Ctx, orderId: string, status: string, paymentStatus?: string) {
  const user = requireUser(ctx);
  const order = ctx.s.orders.find((o) => o.id === orderId || o.order_number === orderId);
  if (!order) fail(404, 'Commande introuvable');
  const isBuyer = order.buyer_id === user.id;
  const isSeller = order.seller_id === user.id;
  if (!isBuyer && !isSeller && user.role !== 'admin') fail(403, 'Accès refusé.');
  const current = String(order.status);
  const sellerAllowed: Record<string, string[]> = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['shipped', 'cancelled'],
    shipped: ['completed'],
  };
  const buyerAllowed: Record<string, string[]> = { pending: ['cancelled'], shipped: ['completed'] };
  const allowed = user.role === 'admin' ? true : isSeller ? (sellerAllowed[current] ?? []).includes(status) : (buyerAllowed[current] ?? []).includes(status);
  if (current === status) fail(400, 'La commande est déjà dans cet état.');
  if (!['pending', 'confirmed', 'shipped', 'completed', 'cancelled', 'refunded'].includes(status)) fail(422, 'Statut invalide.');
  if (!allowed) fail(403, `Transition ${current} → ${status} non autorisée.`);
  order.status = status;
  order.updated_at = nowIso();
  if (status === 'completed') order.payment_status = 'paid';
  if (status === 'refunded') order.payment_status = 'refunded';
  if (user.role === 'admin' && paymentStatus) order.payment_status = paymentStatus;
  await putRecord('orders', order);
  if (status === 'cancelled' || status === 'refunded') {
    const item = ctx.s.orderItems.find((i) => i.order_id === order.id);
    const product = item ? ctx.s.products.find((p) => p.id === item.product_id) : null;
    if (product && product.status === 'sold') {
      product.status = 'active';
      product.updated_at = nowIso();
      await putRecord('products', product);
    }
  }
  return { ok: true };
}

/* ------------------------------------------------------------------ reviews */

async function createReview(ctx: Ctx, body: Row) {
  const user = requireUser(ctx);
  const order = ctx.s.orders.find((o) => o.id === body.orderId);
  if (!order) fail(404, 'Commande introuvable');
  if (order.buyer_id !== user.id) fail(403, 'Seul l’acheteur peut évaluer cette commande.');
  if (order.status !== 'completed') fail(409, 'La commande doit être terminée avant de laisser un avis.');
  if (ctx.s.reviews.some((r) => r.order_id === order.id)) fail(409, 'Un avis a déjà été publié pour cette commande.');
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail(422, 'Note invalide.');
  const item = ctx.s.orderItems.find((i) => i.order_id === order.id);
  const product = item ? ctx.s.products.find((p) => p.id === item.product_id) : null;
  if (!product) fail(409, 'Produit introuvable pour cette commande.');
  const now = nowIso();
  const review = {
    id: newId('rev'),
    product_id: product.id,
    order_id: order.id,
    buyer_id: user.id,
    seller_id: order.seller_id,
    rating,
    comment: body.comment ? asString(body.comment).slice(0, 1000) : null,
    seller_response: null,
    status: 'published',
    created_at: now,
    updated_at: now,
  };
  await putRecord('reviews', review);
  ctx.s.reviews.push(review);
  await recalcStoreRating(ctx, order.seller_id);
  await notify(ctx.s, order.seller_id, 'review', 'Nouvel avis reçu', `${nameOf(ctx.s, user.id)} vous a attribué ${rating}/5.`, `/seller/reviews`);
  return { review };
}

async function recalcStoreRating(ctx: Ctx, sellerId: string) {
  const store = storeOf(ctx.s, sellerId);
  if (!store) return;
  const published = ctx.s.reviews.filter((r) => r.seller_id === sellerId && r.status === 'published');
  store.rating_count = published.length;
  store.rating_avg = published.length ? Number((published.reduce((sum, r) => sum + Number(r.rating), 0) / published.length).toFixed(2)) : 0;
  await putRecord('seller_stores', store);
}

/* ------------------------------------------------------------------ seller */

async function sellerOverview(ctx: Ctx) {
  const user = requireSeller(ctx);
  const store = storeOf(ctx.s, user.id);
  if (!store) fail(404, 'Boutique introuvable');
  const products = ctx.s.products.filter((p) => p.seller_id === user.id && !p.deleted_at);
  const orders = ctx.s.orders.filter((o) => o.seller_id === user.id);
  const listings: Row = { active: 0, paused: 0, sold: 0, draft: 0, expired: 0, removed: 0 };
  for (const p of products) listings[p.status] = (listings[p.status] ?? 0) + 1;
  const orderCounts: Row = { pending: 0, confirmed: 0, shipped: 0, completed: 0, cancelled: 0, refunded: 0 };
  for (const o of orders) orderCounts[o.status] = (orderCounts[o.status] ?? 0) + 1;
  const published = ctx.s.reviews.filter((r) => r.seller_id === user.id && r.status === 'published');
  return {
    store: { id: store.id, slug: store.slug, name: store.name, verified: store.is_verified === 1, rating: Number(store.rating_avg ?? 0), ratingCount: Number(store.rating_count ?? 0) },
    listings,
    orders: orderCounts,
    views: products.reduce((sum, p) => sum + Number(p.view_count ?? 0), 0),
    favorites: products.reduce((sum, p) => sum + Number(p.favorite_count ?? 0), 0),
    revenue: orders.filter((o) => o.status === 'completed').reduce((sum, o) => sum + Number(o.total_dzd), 0),
    ratingAverage: published.length ? Number((published.reduce((sum, r) => sum + Number(r.rating), 0) / published.length).toFixed(1)) : 0,
    ratingCount: published.length,
    unreadMessages: ctx.s.conversations.filter((c) => c.seller_id === user.id).reduce((sum, c) => sum + Number(c.seller_unread ?? 0), 0),
    recentOrders: orders
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .slice(0, 5)
      .map((o) => ({ id: o.id, orderNumber: o.order_number, status: o.status, total: Number(o.total_dzd), createdAt: o.created_at, buyer: o.delivery_name })),
    topListings: [...products]
      .sort((a, b) => Number(b.view_count) - Number(a.view_count))
      .slice(0, 5)
      .map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        views: Number(p.view_count ?? 0),
        favorites: Number(p.favorite_count ?? 0),
        price: Number(p.price_dzd),
        status: p.status,
        image: imagesOf(ctx.s, p.id)[0]?.url ?? null,
      })),
  };
}

function sellerStats(ctx: Ctx) {
  const user = requireSeller(ctx);
  const products = ctx.s.products.filter((p) => p.seller_id === user.id && !p.deleted_at);
  const productIds = new Set(products.map((p) => p.id));
  const days: { day: string; total: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const day = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
    days.push({ day, total: ctx.s.views.filter((v) => productIds.has(v.product_id) && String(v.created_at).slice(0, 10) === day).length });
  }
  const monthly = new Map<string, { month: string; orders: number; revenue: number }>();
  for (const order of ctx.s.orders.filter((o) => o.seller_id === user.id && ['completed', 'confirmed', 'shipped'].includes(o.status))) {
    const month = String(order.created_at).slice(0, 7);
    const row = monthly.get(month) ?? { month, orders: 0, revenue: 0 };
    row.orders += 1;
    row.revenue += Number(order.total_dzd);
    monthly.set(month, row);
  }
  const conditions = new Map<string, number>();
  const categories = new Map<string, number>();
  for (const p of products) {
    conditions.set(p.condition, (conditions.get(p.condition) ?? 0) + 1);
    const name = categoryById(ctx.s, p.category_id)?.name_en ?? 'Autre';
    categories.set(name, (categories.get(name) ?? 0) + 1);
  }
  return {
    dailyViews: days,
    monthlySales: [...monthly.values()].sort((a, b) => a.month.localeCompare(b.month)).slice(-6),
    conditions: [...conditions.entries()].map(([condition, total]) => ({ condition, total })),
    categories: [...categories.entries()].slice(0, 6).map(([category, total]) => ({ category, total })),
    enquiries: ctx.s.conversations.filter((c) => c.seller_id === user.id).length,
  };
}

function sellerReviews(ctx: Ctx) {
  const user = requireSeller(ctx);
  return {
    reviews: ctx.s.reviews
      .filter((r) => r.seller_id === user.id)
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        sellerResponse: r.seller_response,
        status: r.status,
        createdAt: r.created_at,
        buyerName: nameOf(ctx.s, r.buyer_id),
        product: {
          title: ctx.s.products.find((p) => p.id === r.product_id)?.title ?? null,
          slug: ctx.s.products.find((p) => p.id === r.product_id)?.slug ?? null,
        },
      })),
  };
}

/* ------------------------------------------------------------------ admin */

function paginate<T>(rows: T[], query: Query, fallbackLimit = 20) {
  const page = Math.max(1, num(query.page) ?? 1);
  const limit = Math.min(100, Math.max(1, num(query.limit) ?? fallbackLimit));
  const total = rows.length;
  return { rows: rows.slice((page - 1) * limit, page * limit), pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
}

function adminOverview(ctx: Ctx) {
  const s = ctx.s;
  const today = new Date().toISOString().slice(0, 10);
  return {
    totals: {
      users: s.users.filter((u) => !u.deleted_at).length,
      sellers: s.users.filter((u) => u.is_seller === 1 && !u.deleted_at).length,
      suspended: s.users.filter((u) => u.status === 'suspended').length,
      products: s.products.filter((p) => !p.deleted_at).length,
      activeProducts: s.products.filter((p) => p.status === 'active' && !p.deleted_at).length,
      productsToday: s.products.filter((p) => String(p.created_at).slice(0, 10) === today).length,
      orders: s.orders.length,
      gmv: s.orders.filter((o) => o.status === 'completed').reduce((sum, o) => sum + Number(o.total_dzd), 0),
      pendingOrders: s.orders.filter((o) => o.status === 'pending').length,
      openReports: s.reports.filter((r) => ['open', 'reviewing'].includes(r.status)).length,
      reviews: s.reviews.filter((r) => r.status === 'published').length,
      messages: s.messages.length,
      usersToday: s.users.filter((u) => String(u.created_at).slice(0, 10) === today).length,
    },
    latestUsers: [...s.users]
      .filter((u) => !u.deleted_at)
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .slice(0, 6)
      .map((u) => ({ id: u.id, email: u.email, name: profileOf(s, u.id)?.full_name ?? null, role: u.role, status: u.status, isSeller: u.is_seller === 1, createdAt: u.created_at })),
    latestOrders: [...s.orders]
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .slice(0, 6)
      .map((o) => ({
        id: o.id,
        orderNumber: o.order_number,
        status: o.status,
        total: Number(o.total_dzd),
        title: s.orderItems.find((i) => i.order_id === o.id)?.title_snapshot ?? null,
        createdAt: o.created_at,
      })),
    openReports: s.reports
      .filter((r) => ['open', 'reviewing'].includes(r.status))
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
      .slice(0, 5)
      .map((r) => ({
        id: r.id,
        reason: r.reason,
        status: r.status,
        title: s.products.find((p) => p.id === r.product_id)?.title ?? null,
        slug: s.products.find((p) => p.id === r.product_id)?.slug ?? null,
        createdAt: r.created_at,
      })),
  };
}

function adminUsers(ctx: Ctx, query: Query) {
  const q = asString(query.q).toLowerCase();
  const role = asString(query.role);
  const status = asString(query.status);
  const rows = ctx.s.users
    .filter((u) => !u.deleted_at)
    .filter((u) => (!role || u.role === role) && (!status || u.status === status))
    .filter((u) => !q || `${u.email} ${profileOf(ctx.s, u.id)?.full_name ?? ''}`.toLowerCase().includes(q))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .map((u) => ({
      id: u.id,
      email: u.email,
      name: profileOf(ctx.s, u.id)?.full_name ?? u.email,
      role: u.role,
      status: u.status,
      isSeller: u.is_seller === 1,
      phone: profileOf(ctx.s, u.id)?.phone ?? null,
      city: profileOf(ctx.s, u.id)?.city ?? null,
      wilaya: profileOf(ctx.s, u.id)?.wilaya ?? null,
      listings: ctx.s.products.filter((p) => p.seller_id === u.id && !p.deleted_at).length,
      purchases: ctx.s.orders.filter((o) => o.buyer_id === u.id).length,
      createdAt: u.created_at,
      lastLoginAt: u.last_login_at,
    }));
  const { rows: pageRows, pagination } = paginate(rows, query, 20);
  return { users: pageRows, pagination };
}

async function adminPatchUser(ctx: Ctx, id: string, body: Row) {
  const admin = requireAdmin(ctx);
  const target = ctx.s.users.find((u) => u.id === id && !u.deleted_at);
  if (!target) fail(404, 'Utilisateur introuvable');
  if (target.id === admin.id && (body.status === 'suspended' || body.role === 'user')) fail(400, 'Vous ne pouvez pas rétrograder ou suspendre votre propre compte.');
  if (body.role && body.role !== 'admin' && ctx.s.users.filter((u) => u.role === 'admin' && u.status === 'active').length <= 1) {
    fail(400, 'Au moins un administrateur doit rester actif.');
  }
  if (body.role) target.role = body.role;
  if (body.status) target.status = body.status;
  if (body.isSeller !== undefined) target.is_seller = body.isSeller ? 1 : 0;
  target.updated_at = nowIso();
  await putRecord('users', target);
  return { ok: true };
}

function adminProducts(ctx: Ctx, query: Query) {
  const q = asString(query.q).toLowerCase();
  const status = asString(query.status);
  const categoryId = asString(query.category);
  const rows = ctx.s.products
    .filter((p) => !p.deleted_at)
    .filter((p) => (!status || p.status === status) && (!categoryId || p.category_id === categoryId))
    .filter((p) => !q || `${p.title} ${userById(ctx.s, p.seller_id)?.email ?? ''}`.toLowerCase().includes(q))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      price: Number(p.price_dzd),
      status: p.status,
      isFeatured: p.is_featured === 1,
      isDemo: p.is_demo === 1,
      views: Number(p.view_count ?? 0),
      createdAt: p.created_at,
      seller: { email: userById(ctx.s, p.seller_id)?.email ?? '', name: profileOf(ctx.s, p.seller_id)?.full_name ?? null },
      category: categoryById(ctx.s, p.category_id)?.name_en ?? null,
      image: imagesOf(ctx.s, p.id)[0]?.url ?? null,
    }));
  const { rows: pageRows, pagination } = paginate(rows, query, 20);
  return { products: pageRows, pagination };
}

function adminCategories(ctx: Ctx) {
  return {
    categories: ctx.s.categories.map((category) => {
      const payload = categoryPayload(ctx.s, category);
      payload.subcategories = ctx.s.subcategories
        .filter((sub) => sub.category_id === category.id)
        .sort((a, b) => Number(a.sort_order) - Number(b.sort_order))
        .map((sub) => ({
          id: sub.id,
          categoryId: sub.category_id,
          slug: sub.slug,
          name: { en: sub.name_en, fr: sub.name_fr, ar: sub.name_ar },
          sortOrder: sub.sort_order,
          isActive: sub.is_active === 1,
        }));
      payload.isActive = category.is_active === 1;
      return payload;
    }),
  };
}

async function saveCategory(ctx: Ctx, body: Row, id?: string) {
  requireAdmin(ctx);
  const nameFr = asString(body.nameFr).trim();
  if (!nameFr) fail(422, 'Le nom français est requis.');
  let category = id ? ctx.s.categories.find((c) => c.id === id) : null;
  const now = nowIso();
  if (!category) {
    let slug = slugify(nameFr);
    if (!slug) slug = `categorie-${newId('c').slice(-5)}`;
    if (ctx.s.categories.some((c) => c.slug === slug)) slug = `${slug}-${newId('c').slice(-4)}`;
    category = { id: newId('cat'), slug, created_at: now, deleted_at: null };
    ctx.s.categories.push(category);
  }
  category.name_en = asString(body.nameEn) || nameFr;
  category.name_fr = nameFr;
  category.name_ar = asString(body.nameAr) || nameFr;
  category.icon = body.icon ?? category.icon ?? null;
  category.image_url = body.imageUrl ?? category.image_url ?? null;
  category.sort_order = Number(body.sortOrder ?? category.sort_order ?? 0);
  category.is_active = body.isActive === false ? 0 : 1;
  category.updated_at = now;
  await putRecord('categories', category);
  return { ok: true, category: categoryPayload(ctx.s, category) };
}

async function saveSubcategory(ctx: Ctx, body: Row, id?: string) {
  requireAdmin(ctx);
  const category = ctx.s.categories.find((c) => c.id === body.categoryId);
  if (!category) fail(422, 'Catégorie inconnue.');
  const nameFr = asString(body.nameFr).trim();
  if (!nameFr) fail(422, 'Le nom français est requis.');
  let sub = id ? ctx.s.subcategories.find((s) => s.id === id) : null;
  const now = nowIso();
  if (!sub) {
    let slug = slugify(nameFr) || `sous-categorie-${newId('s').slice(-5)}`;
    if (ctx.s.subcategories.some((s) => s.category_id === category.id && s.slug === slug)) slug = `${slug}-${newId('s').slice(-4)}`;
    sub = { id: newId('sub'), category_id: category.id, slug, created_at: now };
    ctx.s.subcategories.push(sub);
  }
  sub.category_id = category.id;
  sub.name_en = asString(body.nameEn) || nameFr;
  sub.name_fr = nameFr;
  sub.name_ar = asString(body.nameAr) || nameFr;
  sub.sort_order = Number(body.sortOrder ?? sub.sort_order ?? 0);
  sub.is_active = body.isActive === false ? 0 : 1;
  await putRecord('subcategories', sub);
  return { ok: true, subcategory: { id: sub.id, slug: sub.slug, name: { en: sub.name_en, fr: sub.name_fr, ar: sub.name_ar } } };
}

function adminReports(ctx: Ctx, query: Query) {
  const status = asString(query.status);
  const rows = ctx.s.reports
    .filter((r) => !status || r.status === status)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .map((r) => {
      const product = ctx.s.products.find((p) => p.id === r.product_id);
      return {
        id: r.id,
        reason: r.reason,
        details: r.details,
        status: r.status,
        resolutionNote: r.resolution_note,
        createdAt: r.created_at,
        product: { id: product?.id ?? null, title: product?.title ?? null, slug: product?.slug ?? null, status: product?.status ?? null },
        reporter: r.reporter_id ? nameOf(ctx.s, r.reporter_id) : null,
      };
    });
  const { rows: pageRows, pagination } = paginate(rows, query, 20);
  return { reports: pageRows, pagination };
}

function adminReviews(ctx: Ctx, query: Query) {
  const status = asString(query.status);
  const rows = ctx.s.reviews
    .filter((r) => !status || r.status === status)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .map((r) => {
      const product = ctx.s.products.find((p) => p.id === r.product_id);
      return {
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        sellerResponse: r.seller_response,
        status: r.status,
        createdAt: r.created_at,
        product: { title: product?.title ?? null, slug: product?.slug ?? null },
        buyer: nameOf(ctx.s, r.buyer_id),
        seller: nameOf(ctx.s, r.seller_id),
      };
    });
  const { rows: pageRows, pagination } = paginate(rows, query, 20);
  return { reviews: pageRows, pagination };
}

function adminOrders(ctx: Ctx, query: Query) {
  const status = asString(query.status);
  const q = asString(query.q).toLowerCase();
  const rows = ctx.s.orders
    .filter((o) => !status || o.status === status)
    .filter((o) => {
      if (!q) return true;
      const item = ctx.s.orderItems.find((i) => i.order_id === o.id);
      return `${o.order_number} ${o.delivery_name} ${o.delivery_city} ${item?.title_snapshot ?? ''}`.toLowerCase().includes(q);
    })
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      status: o.status,
      paymentMethod: o.payment_method,
      paymentStatus: o.payment_status,
      total: Number(o.total_dzd),
      createdAt: o.created_at,
      itemTitle: ctx.s.orderItems.find((i) => i.order_id === o.id)?.title_snapshot ?? null,
      buyerEmail: userById(ctx.s, o.buyer_id)?.email ?? '',
      sellerEmail: userById(ctx.s, o.seller_id)?.email ?? '',
      deliveryCity: o.delivery_city,
    }));
  const { rows: pageRows, pagination } = paginate(rows, query, 20);
  return { orders: pageRows, pagination };
}

function parseSettings(rows: Row[]): Record<string, unknown> {
  const settings: Record<string, unknown> = {};
  for (const row of rows) {
    try {
      settings[row.key] = JSON.parse(row.value);
    } catch {
      settings[row.key] = row.value;
    }
  }
  return settings;
}

/* ------------------------------------------------------------------ dispatcher */

async function audit(ctx: Ctx, action: string, entityType: string | null, entityId: string | null, meta?: unknown) {
  const admin = ctx.user;
  if (!admin) return;
  const row = {
    id: newId('log'),
    admin_id: admin.id,
    action,
    entity_type: entityType,
    entity_id: entityId,
    meta: meta ? JSON.stringify(meta) : null,
    ip: 'local-demo',
    created_at: nowIso(),
  };
  ctx.s.logs.push(row);
  await putRecord('admin_logs', row);
}

function publicSettings(ctx: Ctx) {
  const all = parseSettings(ctx.s.settings);
  const allowed = ['site_name', 'support_email', 'support_phone', 'currency', 'listing_days', 'payment_methods', 'announcement'];
  return Object.fromEntries(Object.entries(all).filter(([key]) => allowed.includes(key)));
}

export async function localRequest<T>(method: string, path: string, query: Query = {}, body?: unknown): Promise<T> {
  const ctx = await context();
  const s = ctx.s;
  const m = method.toUpperCase();
  const clean = path.replace(/\/+$/, '') || '/';
  const payload = (body ?? {}) as Row;
  const viewer = ctx.user?.id ?? null;

  /* health & public catalog */
  if (m === 'GET' && (clean === '/health' || clean === '/api/health')) return { ok: true, mode: 'local-indexeddb' } as T;
  if (m === 'GET' && clean === '/categories') return { categories: s.categories.filter((c) => c.is_active === 1 && !c.deleted_at).sort((a, b) => Number(a.sort_order) - Number(b.sort_order)).map((c) => categoryPayload(s, c)) } as T;
  const categoryMatch = clean.match(/^\/categories\/([^/]+)$/);
  if (m === 'GET' && categoryMatch) {
    const key = decodeURIComponent(categoryMatch[1]);
    const category = s.categories.find((c) => c.is_active === 1 && !c.deleted_at && (c.slug === key || c.id === key));
    if (!category) fail(404, 'Catégorie introuvable');
    const products = s.products.filter((p) => p.category_id === category.id && p.status === 'active' && !p.deleted_at);
    const prices = products.map((p) => Number(p.price_dzd));
    return {
      category: categoryPayload(s, category),
      stats: { total: products.length, minPrice: prices.length ? Math.min(...prices) : 0, maxPrice: prices.length ? Math.max(...prices) : 0 },
    } as T;
  }
  if (m === 'GET' && clean === '/settings/public') return { settings: publicSettings(ctx) } as T;
  if (m === 'GET' && clean === '/marketplace/stats') {
    return {
      listings: s.products.filter((p) => p.status === 'active' && !p.deleted_at).length,
      sellers: s.users.filter((u) => u.is_seller === 1 && u.status === 'active' && !u.deleted_at).length,
      sold: s.products.filter((p) => p.status === 'sold' && !p.deleted_at).length,
      categories: s.categories.filter((c) => c.is_active === 1 && !c.deleted_at).length,
      reviews: s.reviews.filter((r) => r.status === 'published').length,
    } as T;
  }
  if (m === 'GET' && clean === '/suggest') {
    const q = asString(query.q).trim().toLowerCase();
    if (q.length < 2) return { suggestions: [] } as T;
    const categories = s.categories
      .filter((c) => c.is_active === 1 && [c.name_en, c.name_fr, c.name_ar].some((name) => String(name).toLowerCase().includes(q)))
      .slice(0, 3)
      .map((c) => ({ type: 'category', label: c.name_fr, name: { en: c.name_en, fr: c.name_fr, ar: c.name_ar }, href: `/category/${c.slug}` }));
    const products = s.products
      .filter((p) => p.status === 'active' && !p.deleted_at && String(p.title).toLowerCase().includes(q))
      .sort((a, b) => Number(b.view_count) - Number(a.view_count))
      .slice(0, 6)
      .map((p) => ({ type: 'product', label: p.title, href: `/product/${p.slug}`, price: Number(p.price_dzd) }));
    return { suggestions: [...categories, ...products] } as T;
  }
  if (m === 'GET' && clean === '/products') return listProducts(s, query, viewer) as T;
  if (m === 'GET' && clean === '/favorites') {
    const user = requireUser(ctx);
    const products = s.favorites
      .filter((f) => f.user_id === user.id)
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .map((f) => s.products.find((p) => p.id === f.product_id && !p.deleted_at))
      .filter((p): p is Row => Boolean(p))
      .map((p) => productPayload(s, p, user.id));
    return { products } as T;
  }
  if (m === 'GET' && clean === '/stores') {
    const limit = Math.min(24, Math.max(1, num(query.limit) ?? 8));
    const stores = s.stores
      .filter((st) => !st.deleted_at && s.products.some((p) => p.store_id === st.id && p.status === 'active'))
      .sort((a, b) => Number(b.is_verified) - Number(a.is_verified) || Number(b.rating_avg) - Number(a.rating_avg))
      .slice(0, limit)
      .map((st) => storePayload(s, st));
    return { stores } as T;
  }
  const storeMatch = clean.match(/^\/stores\/([^/]+)$/);
  if (m === 'GET' && storeMatch) {
    const store = s.stores.find((st) => st.slug === decodeURIComponent(storeMatch[1]) && !st.deleted_at);
    if (!store) fail(404, 'Boutique introuvable');
    const reviews = s.reviews
      .filter((r) => r.seller_id === store.user_id && r.status === 'published')
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .slice(0, 12)
      .map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        sellerResponse: r.seller_response,
        createdAt: r.created_at,
        buyerName: nameOf(s, r.buyer_id),
        product: {
          title: s.products.find((p) => p.id === r.product_id)?.title ?? null,
          slug: s.products.find((p) => p.id === r.product_id)?.slug ?? null,
        },
      }));
    return { store: { ...storePayload(s, store, true), isOwner: ctx.user?.id === store.user_id }, reviews } as T;
  }

  /* auth */
  if (m === 'POST' && clean === '/auth/register') return register(ctx, payload) as Promise<T>;
  if (m === 'POST' && clean === '/auth/login') return login(ctx, payload) as Promise<T>;
  if (m === 'POST' && clean === '/auth/logout') {
    clearSession();
    return { ok: true } as T;
  }
  if (m === 'GET' && clean === '/auth/me') return { user: ctx.user ? currentUserPayload(s, ctx.user) : null } as T;
  if (m === 'PATCH' && clean === '/auth/me') {
    const user = requireUser(ctx);
    const profile = profileOf(s, user.id);
    if (!profile) fail(404, 'Profil introuvable');
    if (payload.fullName !== undefined) profile.full_name = asString(payload.fullName).trim() || profile.full_name;
    if (payload.avatarUrl !== undefined) profile.avatar_url = asString(payload.avatarUrl) || null;
    for (const field of ['phone', 'bio', 'city', 'wilaya', 'address'] as const) {
      if (payload[field] !== undefined) profile[field] = payload[field] || null;
    }
    if (payload.locale) profile.locale = payload.locale;
    profile.updated_at = nowIso();
    await putRecord('user_profiles', profile);
    return { user: currentUserPayload(s, user) } as T;
  }
  if (m === 'POST' && clean === '/auth/me/password') {
    const user = requireUser(ctx);
    if (!(await verifyPassword(asString(payload.currentPassword), String(user.password_hash)))) fail(400, 'Mot de passe actuel incorrect.');
    const issues = passwordIssues(asString(payload.newPassword));
    if (issues.length) fail(422, `Mot de passe trop faible : ${issues.join(', ')}.`);
    user.password_hash = await hashPassword(asString(payload.newPassword));
    user.updated_at = nowIso();
    await putRecord('users', user);
    return { ok: true } as T;
  }
  if (m === 'DELETE' && clean === '/auth/me') {
    const user = requireUser(ctx);
    user.status = 'deleted';
    user.deleted_at = nowIso();
    user.email = `deleted+${user.id}@souq.invalid`;
    await putRecord('users', user);
    for (const product of s.products.filter((p) => p.seller_id === user.id)) {
      product.status = 'removed';
      product.deleted_at = nowIso();
      await putRecord('products', product);
    }
    clearSession();
    return { ok: true } as T;
  }
  if (m === 'POST' && clean === '/auth/forgot-password') {
    const email = asString(payload.email).toLowerCase();
    const user = s.users.find((u) => String(u.email).toLowerCase() === email && u.status === 'active' && !u.deleted_at);
    let devResetUrl: string | null = null;
    if (user) {
      const token = randomToken();
      const row = { id: newId('rst'), user_id: user.id, token, expires_at: new Date(Date.now() + 3_600_000).toISOString(), used_at: null, created_at: nowIso() };
      await putRecord('password_resets', row);
      s.resets.push(row);
      devResetUrl = `${import.meta.env.BASE_URL}reset-password?token=${token}`;
    }
    return { ok: true, message: 'Si un compte existe, un lien de réinitialisation local a été généré.', devResetUrl } as T;
  }
  if (m === 'POST' && clean === '/auth/reset-password') {
    const row = s.resets.find((r) => r.token === asString(payload.token) && !r.used_at && new Date(r.expires_at).getTime() > Date.now());
    if (!row) fail(400, 'Ce lien de réinitialisation est invalide ou expiré.');
    const issues = passwordIssues(asString(payload.password));
    if (issues.length) fail(422, `Mot de passe trop faible : ${issues.join(', ')}.`);
    const user = userById(s, row.user_id);
    if (!user) fail(404, 'Compte introuvable.');
    user.password_hash = await hashPassword(asString(payload.password));
    await putRecord('users', user);
    row.used_at = nowIso();
    await putRecord('password_resets', row);
    clearSession();
    return { ok: true } as T;
  }
  if (m === 'GET' && clean === '/auth/notifications') {
    const user = requireUser(ctx);
    return {
      notifications: s.notifications
        .filter((n) => n.user_id === user.id)
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
        .slice(0, 50)
        .map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, link: n.link, isRead: n.is_read === 1, createdAt: n.created_at })),
    } as T;
  }
  if (m === 'POST' && clean === '/auth/notifications/read') {
    const user = requireUser(ctx);
    const target = payload.id ? s.notifications.find((n) => n.id === payload.id && n.user_id === user.id) : null;
    const rows = target ? [target] : s.notifications.filter((n) => n.user_id === user.id);
    for (const row of rows) {
      row.is_read = 1;
      await putRecord('notifications', row);
    }
    return { ok: true } as T;
  }

  /* favourites */
  if (m === 'POST' && clean === '/favorites') return toggleFavorite(ctx, asString(payload.productId), true) as Promise<T>;
  const favoriteMatch = clean.match(/^\/favorites\/([^/]+)$/);
  if (m === 'DELETE' && favoriteMatch) return toggleFavorite(ctx, decodeURIComponent(favoriteMatch[1]), false) as Promise<T>;

  /* product detail & related */
  const productReviews = clean.match(/^\/products\/([^/]+)\/reviews$/);
  if (m === 'GET' && productReviews) {
    const product = s.products.find((p) => p.slug === decodeURIComponent(productReviews[1]) || p.id === decodeURIComponent(productReviews[1]));
    if (!product) fail(404, 'Annonce introuvable');
    return {
      reviews: s.reviews
        .filter((r) => r.product_id === product.id && r.status === 'published')
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
        .slice(0, 20)
        .map((r) => ({
          id: r.id,
          rating: r.rating,
          comment: r.comment,
          sellerResponse: r.seller_response,
          createdAt: r.created_at,
          buyerName: nameOf(s, r.buyer_id),
        })),
    } as T;
  }
  const productSimilar = clean.match(/^\/products\/([^/]+)\/similar$/);
  if (m === 'GET' && productSimilar) {
    const key = decodeURIComponent(productSimilar[1]);
    const product = s.products.find((p) => (p.slug === key || p.id === key) && !p.deleted_at);
    if (!product) fail(404, 'Annonce introuvable');
    const similar = s.products
      .filter((p) => p.id !== product.id && p.status === 'active' && !p.deleted_at)
      .filter((p) => p.category_id === product.category_id || Math.abs(Number(p.price_dzd) - Number(product.price_dzd)) <= Math.max(2000, Number(product.price_dzd) * 0.4))
      .sort((a, b) => Number(b.category_id === product.category_id) - Number(a.category_id === product.category_id))
      .slice(0, 8)
      .map((p) => productPayload(s, p, viewer));
    return { products: similar } as T;
  }
  const productMatch = clean.match(/^\/products\/([^/]+)$/);
  if (m === 'GET' && productMatch) {
    const key = decodeURIComponent(productMatch[1]);
    const product = s.products.find((p) => !p.deleted_at && (p.slug === key || p.id === key));
    if (!product) fail(404, 'Annonce introuvable');
    if (viewer !== product.seller_id) {
      product.view_count = Number(product.view_count ?? 0) + 1;
      await putRecord('products', product);
      const view = { id: newId('vw'), product_id: product.id, viewer_id: viewer, viewer_key: 'local', created_at: nowIso() };
      s.views.push(view);
      await putRecord('product_views', view);
    }
    return { product: productDetail(s, key, viewer) } as T;
  }

  /* product writes */
  if (m === 'POST' && clean === '/products') {
    const statusOverride = payload.status === 'draft' ? 'draft' : payload.status === 'active' ? 'active' : undefined;
    return { product: await createProduct(ctx, payload, statusOverride) } as T;
  }
  const productStatus = clean.match(/^\/products\/([^/]+)\/status$/);
  if (m === 'POST' && productStatus) return setProductStatus(ctx, decodeURIComponent(productStatus[1]), asString(payload.status)) as Promise<T>;
  const productRenew = clean.match(/^\/products\/([^/]+)\/renew$/);
  if (m === 'POST' && productRenew) return renewProduct(ctx, decodeURIComponent(productRenew[1])) as Promise<T>;
  if (m === 'PATCH' && productMatch) return { product: await updateProduct(ctx, decodeURIComponent(productMatch[1]), payload) } as T;
  if (m === 'DELETE' && productMatch) {
    const user = requireUser(ctx);
    const product = s.products.find((p) => p.id === decodeURIComponent(productMatch[1]) && !p.deleted_at);
    if (!product) fail(404, 'Annonce introuvable');
    if (product.seller_id !== user.id && user.role !== 'admin') fail(403, 'Action non autorisée.');
    product.deleted_at = nowIso();
    product.status = 'removed';
    await putRecord('products', product);
    return { ok: true } as T;
  }

  /* uploads (File API → data URL, kept in IndexedDB with the listing) */
  if (m === 'POST' && clean === '/uploads') return uploadFile(body) as Promise<T>;

  /* conversations */
  if (m === 'GET' && clean === '/conversations') {
    const user = requireUser(ctx);
    const conversations = s.conversations
      .filter((c) => c.buyer_id === user.id || c.seller_id === user.id)
      .sort((a, b) => String(b.last_message_at ?? b.created_at).localeCompare(String(a.last_message_at ?? a.created_at)))
      .map((c) => conversationSummary(s, c, user));
    return { conversations } as T;
  }
  if (m === 'POST' && clean === '/conversations') return startConversation(ctx, payload) as Promise<T>;
  const conversationMessages = clean.match(/^\/conversations\/([^/]+)\/messages$/);
  if (m === 'POST' && conversationMessages) return sendMessage(ctx, decodeURIComponent(conversationMessages[1]), payload) as Promise<T>;
  const conversationRead = clean.match(/^\/conversations\/([^/]+)\/read$/);
  if (m === 'POST' && conversationRead) return readConversation(ctx, decodeURIComponent(conversationRead[1])) as Promise<T>;
  const conversationMatch = clean.match(/^\/conversations\/([^/]+)$/);
  if (m === 'GET' && conversationMatch) {
    const user = requireUser(ctx);
    const conversation = s.conversations.find((c) => c.id === decodeURIComponent(conversationMatch[1]));
    if (!conversation) fail(404, 'Conversation introuvable');
    if (conversation.buyer_id !== user.id && conversation.seller_id !== user.id) fail(403, 'Accès refusé.');
    if (conversation.buyer_id === user.id) conversation.buyer_unread = 0;
    else conversation.seller_unread = 0;
    await putRecord('conversations', conversation);
    return conversationThread(s, conversation, user) as T;
  }

  /* orders */
  if (m === 'POST' && clean === '/orders') return { order: await createOrder(ctx, payload) } as T;
  if (m === 'GET' && clean === '/orders') {
    const user = requireUser(ctx);
    const side = asString(query.side) === 'seller' ? 'seller_id' : 'buyer_id';
    const status = asString(query.status);
    const rows = s.orders
      .filter((o) => o[side] === user.id && (!status || o.status === status))
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    const { rows: pageRows, pagination } = paginate(rows, query, 20);
    return { orders: pageRows.map((o) => orderPayload(s, o)), pagination } as T;
  }
  const orderStatus = clean.match(/^\/orders\/([^/]+)\/status$/);
  if (m === 'PATCH' && orderStatus) return updateOrderStatus(ctx, decodeURIComponent(orderStatus[1]), asString(payload.status), payload.paymentStatus) as Promise<T>;
  const orderMatch = clean.match(/^\/orders\/([^/]+)$/);
  if (m === 'GET' && orderMatch) {
    const user = requireUser(ctx);
    const order = s.orders.find((o) => o.id === decodeURIComponent(orderMatch[1]) || o.order_number === decodeURIComponent(orderMatch[1]));
    if (!order) fail(404, 'Commande introuvable');
    if (order.buyer_id !== user.id && order.seller_id !== user.id && user.role !== 'admin') fail(403, 'Accès refusé.');
    return { order: orderPayload(s, order) } as T;
  }

  /* reviews */
  if (m === 'POST' && clean === '/reviews') return createReview(ctx, payload) as Promise<T>;
  if (m === 'GET' && clean === '/reviews/pending') {
    const user = requireUser(ctx);
    const pending = s.orders
      .filter((o) => o.buyer_id === user.id && o.status === 'completed' && !s.reviews.some((r) => r.order_id === o.id))
      .map((o) => {
        const item = s.orderItems.find((i) => i.order_id === o.id);
        const product = item ? s.products.find((p) => p.id === item.product_id) : null;
        return {
          orderId: o.id,
          orderNumber: o.order_number,
          product: { title: item?.title_snapshot ?? '', slug: product?.slug ?? '', image: item?.image_snapshot ?? null },
        };
      });
    return { pending } as T;
  }
  if (m === 'GET' && clean === '/reviews/mine') {
    const user = requireUser(ctx);
    const reviews = s.reviews
      .filter((r) => r.buyer_id === user.id)
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .map((r) => {
        const product = s.products.find((p) => p.id === r.product_id);
        return {
          id: r.id,
          rating: r.rating,
          comment: r.comment,
          sellerResponse: r.seller_response,
          createdAt: r.created_at,
          status: r.status,
          product: { title: product?.title ?? null, slug: product?.slug ?? null, image: product ? imagesOf(s, product.id)[0]?.url ?? null : null },
        };
      });
    return { reviews } as T;
  }
  const reviewRespond = clean.match(/^\/reviews\/([^/]+)\/respond$/);
  if (m === 'POST' && reviewRespond) {
    const user = requireUser(ctx);
    const review = s.reviews.find((r) => r.id === decodeURIComponent(reviewRespond[1]));
    if (!review) fail(404, 'Avis introuvable');
    if (review.seller_id !== user.id) fail(403, 'Seul le vendeur peut répondre à cet avis.');
    review.seller_response = asString(payload.response).trim().slice(0, 1000);
    review.updated_at = nowIso();
    await putRecord('reviews', review);
    return { ok: true } as T;
  }

  /* reports, contact, newsletter */
  if (m === 'POST' && clean === '/reports') {
    const user = requireUser(ctx);
    if (!payload.productId) fail(422, 'Annonce manquante.');
    const row = {
      id: newId('rpt'),
      reporter_id: user.id,
      product_id: payload.productId,
      reason: asString(payload.reason) || 'other',
      details: payload.details ? asString(payload.details) : null,
      status: 'open',
      resolved_by: null,
      resolution_note: null,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    await putRecord('reports', row);
    s.reports.push(row);
    return { ok: true } as T;
  }
  if (m === 'POST' && clean === '/contact') {
    const row = {
      id: newId('cnt'),
      name: asString(payload.name),
      email: asString(payload.email),
      subject: asString(payload.subject),
      message: asString(payload.message),
      status: 'new',
      created_at: nowIso(),
    };
    if (!row.name || !row.email || !row.subject || !row.message) fail(422, 'Tous les champs sont requis.');
    await putRecord('contact_messages', row);
    return { ok: true } as T;
  }
  if (m === 'POST' && clean === '/newsletter') {
    const email = asString(payload.email).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail(422, 'Adresse e-mail invalide.');
    if (!s.newsletter.some((n) => String(n.email).toLowerCase() === email)) {
      const row = { email, source: asString(payload.source) || 'site', created_at: nowIso() };
      await putRecord('newsletter_subscribers', row);
    }
    return { ok: true } as T;
  }

  /* seller */
  if (m === 'GET' && clean === '/seller/overview') return sellerOverview(ctx) as Promise<T>;
  if (m === 'GET' && clean === '/seller/stats') return sellerStats(ctx) as T;
  if (m === 'GET' && clean === '/seller/reviews') return sellerReviews(ctx) as T;
  if (m === 'GET' && clean === '/seller/store') {
    const user = requireSeller(ctx);
    const store = storeOf(s, user.id);
    if (!store) fail(404, 'Boutique introuvable');
    return { store: { ...storePayload(s, store), createdAt: store.created_at } } as T;
  }
  if (m === 'PATCH' && clean === '/seller/store') {
    const user = requireSeller(ctx);
    const store = storeOf(s, user.id);
    if (!store) fail(404, 'Boutique introuvable');
    if (payload.name !== undefined) store.name = asString(payload.name).trim() || store.name;
    for (const [field, column] of [
      ['description', 'description'],
      ['city', 'city'],
      ['wilaya', 'wilaya'],
      ['phone', 'phone'],
      ['email', 'email'],
      ['responseTime', 'response_time'],
      ['logoUrl', 'logo_url'],
      ['coverUrl', 'cover_url'],
    ] as const) {
      if (payload[field] !== undefined) store[column] = payload[field] || null;
    }
    store.updated_at = nowIso();
    await putRecord('seller_stores', store);
    return { ok: true } as T;
  }
  if (m === 'GET' && clean === '/seller/products') return listProducts(s, { ...query, seller: requireUser(ctx).id, status: asString(query.status) }, viewer, requireUser(ctx).id) as T;

  /* admin */
  if (clean.startsWith('/admin/')) {
    requireAdmin(ctx);
    if (m === 'GET' && clean === '/admin/overview') return adminOverview(ctx) as T;
    if (m === 'GET' && clean === '/admin/users') return adminUsers(ctx, query) as T;
    const adminUser = clean.match(/^\/admin\/users\/([^/]+)$/);
    if (m === 'PATCH' && adminUser) return adminPatchUser(ctx, decodeURIComponent(adminUser[1]), payload) as Promise<T>;
    if (m === 'GET' && clean === '/admin/products') return adminProducts(ctx, query) as T;
    const adminProduct = clean.match(/^\/admin\/products\/([^/]+)$/);
    if (m === 'PATCH' && adminProduct) {
      const product = s.products.find((p) => p.id === decodeURIComponent(adminProduct[1]) && !p.deleted_at);
      if (!product) fail(404, 'Annonce introuvable');
      if (payload.status) {
        if (!['active', 'paused', 'sold', 'expired', 'removed'].includes(payload.status)) fail(422, 'Statut invalide');
        product.status = payload.status;
      }
      if (payload.isFeatured !== undefined) product.is_featured = payload.isFeatured ? 1 : 0;
      if (payload.isDemo !== undefined) product.is_demo = payload.isDemo ? 1 : 0;
      product.updated_at = nowIso();
      await putRecord('products', product);
      await audit(ctx, 'product.update', 'product', product.id, payload);
      return { ok: true } as T;
    }
    if (m === 'DELETE' && adminProduct) {
      const product = s.products.find((p) => p.id === decodeURIComponent(adminProduct[1]));
      if (!product) fail(404, 'Annonce introuvable');
      product.deleted_at = nowIso();
      product.status = 'removed';
      await putRecord('products', product);
      await audit(ctx, 'product.delete', 'product', product.id);
      return { ok: true } as T;
    }
    if (m === 'GET' && clean === '/admin/categories') return adminCategories(ctx) as T;
    if (m === 'POST' && clean === '/admin/categories') {
      const result = await saveCategory(ctx, payload);
      await audit(ctx, 'category.create', 'category', result.category.id, payload);
      return result as T;
    }
    const adminCategory = clean.match(/^\/admin\/categories\/([^/]+)$/);
    if (m === 'PATCH' && adminCategory) return saveCategory(ctx, payload, decodeURIComponent(adminCategory[1])) as Promise<T>;
    if (m === 'DELETE' && adminCategory) {
      const category = s.categories.find((c) => c.id === decodeURIComponent(adminCategory[1]));
      if (!category) fail(404, 'Catégorie introuvable');
      category.deleted_at = nowIso();
      category.is_active = 0;
      await putRecord('categories', category);
      return { ok: true } as T;
    }
    if (m === 'POST' && clean === '/admin/subcategories') return saveSubcategory(ctx, payload) as Promise<T>;
    const adminSubcategory = clean.match(/^\/admin\/subcategories\/([^/]+)$/);
    if (m === 'PATCH' && adminSubcategory) return saveSubcategory(ctx, payload, decodeURIComponent(adminSubcategory[1])) as Promise<T>;
    if (m === 'DELETE' && adminSubcategory) {
      const sub = s.subcategories.find((x) => x.id === decodeURIComponent(adminSubcategory[1]));
      if (!sub) fail(404, 'Sous-catégorie introuvable');
      sub.is_active = 0;
      await putRecord('subcategories', sub);
      return { ok: true } as T;
    }
    if (m === 'GET' && clean === '/admin/reports') return adminReports(ctx, query) as T;
    const adminReport = clean.match(/^\/admin\/reports\/([^/]+)$/);
    if (m === 'PATCH' && adminReport) {
      const report = s.reports.find((r) => r.id === decodeURIComponent(adminReport[1]));
      if (!report) fail(404, 'Signalement introuvable');
      report.status = asString(payload.status) || report.status;
      report.resolution_note = payload.resolutionNote ?? null;
      report.resolved_by = ctx.user?.id ?? null;
      report.updated_at = nowIso();
      await putRecord('reports', report);
      if (report.reporter_id) await notify(s, report.reporter_id, 'report', `Votre signalement a été ${report.status}`, report.resolution_note ?? 'Merci de contribuer à la sécurité de SOUQ.', null);
      await audit(ctx, 'report.update', 'report', report.id, payload);
      return { ok: true } as T;
    }
    if (m === 'GET' && clean === '/admin/reviews') return adminReviews(ctx, query) as T;
    const adminReview = clean.match(/^\/admin\/reviews\/([^/]+)$/);
    if (m === 'PATCH' && adminReview) {
      const review = s.reviews.find((r) => r.id === decodeURIComponent(adminReview[1]));
      if (!review) fail(404, 'Avis introuvable');
      review.status = payload.status === 'hidden' ? 'hidden' : 'published';
      review.updated_at = nowIso();
      await putRecord('reviews', review);
      await recalcStoreRating(ctx, review.seller_id);
      await audit(ctx, 'review.update', 'review', review.id, payload);
      return { ok: true } as T;
    }
    if (m === 'GET' && clean === '/admin/orders') return adminOrders(ctx, query) as T;
    if (m === 'GET' && clean === '/admin/settings') return { settings: parseSettings(s.settings) } as T;
    if (m === 'PUT' && clean === '/admin/settings') {
      const now = nowIso();
      for (const [key, value] of Object.entries(payload)) {
        if (!/^[a-z0-9_]{2,60}$/.test(key)) fail(422, `Clé invalide : ${key}`);
        const row = { key, value: JSON.stringify(value), updated_at: now };
        const existing = s.settings.find((x) => x.key === key);
        if (existing) existing.value = row.value;
        else s.settings.push(row);
        await putRecord('site_settings', row);
      }
      await audit(ctx, 'settings.update', 'settings', null, payload);
      return { ok: true } as T;
    }
    if (m === 'GET' && clean === '/admin/contact-messages') {
      return {
        messages: s.contacts
          .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
          .slice(0, 100)
          .map((m) => ({ id: m.id, name: m.name, email: m.email, subject: m.subject, message: m.message, status: m.status, createdAt: m.created_at })),
      } as T;
    }
    const adminContact = clean.match(/^\/admin\/contact-messages\/([^/]+)$/);
    if (m === 'PATCH' && adminContact) {
      const message = s.contacts.find((x) => x.id === decodeURIComponent(adminContact[1]));
      if (!message) fail(404, 'Message introuvable');
      message.status = ['new', 'read', 'archived'].includes(asString(payload.status)) ? payload.status : 'new';
      await putRecord('contact_messages', message);
      return { ok: true } as T;
    }
    if (m === 'GET' && clean === '/admin/logs') {
      const rows = s.logs
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
        .map((log) => ({
          id: log.id,
          action: log.action,
          entityType: log.entity_type,
          entityId: log.entity_id,
          meta: log.meta,
          ip: log.ip,
          admin: userById(s, log.admin_id)?.email ?? null,
          createdAt: log.created_at,
        }));
      const { rows: pageRows, pagination } = paginate(rows, query, 30);
      return { logs: pageRows, pagination } as T;
    }
  }

  if (m === 'GET' && clean === '/categories') return { categories: [] } as T;

  fail(404, `Point d’API local inconnu : ${m} ${clean}`);
}
