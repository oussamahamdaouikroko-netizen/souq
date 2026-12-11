import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Camera,
  CheckCheck,
  Heart,
  Loader2,
  MessageCircle,
  PackageCheck,
  PenLine,
  Send,
  Settings,
  ShoppingBag,
  Star,
  Store,
  Trash2,
  User,
} from 'lucide-react';
import clsx from 'clsx';
import { api, type ConversationSummary, type CurrentUser, type Notification, type Order, type Product, type Review } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useI18n } from '../../lib/i18n';
import { useToast } from '../../lib/toast';
import { AccountLayout } from '../../components/AccountLayout';
import { ProductCard } from '../../components/ProductCard';
import { Alert, Avatar, EmptyState, FieldError, PageLoader, StatCard, Stars } from '../../components/ui';
import { OrderCard, OrderStatusBadge, ReviewModal } from '../../components/OrderCard';
import { WILAYAS } from '../../../../shared/constants';
import { usePageMeta } from '../../lib/seo';
import { compressImage } from '../../lib/image';

/* ------------------------------------------------------------------ dashboard */

export function BuyerDashboardPage() {
  const { t, formatPrice, formatRelative, formatDate } = useI18n();
  const { user, patchUser } = useAuth();
  const { notify } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  usePageMeta({ title: t('nav.dashboard') });

  const loadNotifications = () => api.get<{ notifications: Notification[] }>('/auth/notifications').then((d) => setNotifications(d.notifications));

  useEffect(() => {
    Promise.all([
      api.get<{ orders: Order[] }>('/orders', { limit: 5 }).catch(() => ({ orders: [] })),
      loadNotifications().catch(() => undefined),
    ])
      .then(([orderData]) => setOrders(orderData.orders))
      .finally(() => setLoading(false));
  }, []);

  const markRead = async () => {
    await api.post('/auth/notifications/read', {});
    await loadNotifications();
    if (user) patchUser({ counts: { ...user.counts, unreadNotifications: 0 } });
    notify(t('account.markAllRead'));
  };

  const unread = notifications.filter((n) => !n.isRead).length;

  return (
    <AccountLayout
      area="buyer"
      title={t('account.welcome', { name: user?.fullName.split(' ')[0] ?? '' })}
      subtitle={t('account.dashboardSub')}
      action={
        <Link to="/products" className="btn btn-primary btn-sm">
          <ShoppingBag size={14} /> {t('nav.products')}
        </Link>
      }
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label={t('nav.purchases')} value={user?.counts.purchases ?? 0} icon={<ShoppingBag size={16} />} />
        <StatCard label={t('nav.favorites')} value={user?.counts.favorites ?? 0} icon={<Heart size={16} />} />
        <StatCard label={t('nav.messages')} value={user?.counts.unreadConversations ?? 0} icon={<MessageCircle size={16} />} hint={t('seller.unreadMessages')} />
        <StatCard label={t('account.notifications')} value={unread} icon={<Bell size={16} />} tone={unread ? 'clay' : 'cream'} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg text-ink">{t('account.purchases')}</h2>
            <Link to="/account/purchases" className="text-[11px] font-semibold text-clay hover:underline">
              {t('common.seeAll')}
            </Link>
          </div>
          {loading ? (
            <p className="py-6 text-sm text-muted">{t('common.loading')}</p>
          ) : orders.length === 0 ? (
            <div className="py-6">
              <EmptyState title={t('account.purchasesEmpty')} action={<Link to="/products" className="btn btn-outline btn-sm">{t('nav.products')}</Link>} />
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-line/60">
              {orders.map((order) => (
                <li key={order.id} className="flex items-center gap-3 py-3">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-sand">
                    {order.items[0]?.image && <img src={order.items[0].image} alt="" className="h-full w-full object-cover" loading="lazy" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{order.items[0]?.title}</p>
                    <p className="text-[11px] text-muted">
                      {order.orderNumber} · {formatDate(order.createdAt)}
                    </p>
                  </div>
                  <div className="text-end">
                    <OrderStatusBadge status={order.status} />
                    <p className="mt-1 text-xs font-semibold text-ink">{formatPrice(order.total)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-5">
          <div className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg text-ink">{t('account.notifications')}</h2>
              {unread > 0 && (
                <button type="button" onClick={markRead} className="flex items-center gap-1 text-[11px] font-semibold text-clay hover:underline">
                  <CheckCheck size={12} /> {t('account.markAllRead')}
                </button>
              )}
            </div>
            {notifications.length === 0 ? (
              <p className="mt-3 text-sm text-muted">{t('account.noNotifications')}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {notifications.slice(0, 6).map((notification) => (
                  <li key={notification.id} className={clsx('rounded-xl border p-3', notification.isRead ? 'border-line/60 bg-paper/50' : 'border-clay/20 bg-clay/5')}>
                    <Link to={notification.link ?? '/account'} className="block">
                      <p className="text-xs font-semibold text-ink">{notification.title}</p>
                      {notification.body && <p className="mt-0.5 line-clamp-2 text-[11px] text-muted">{notification.body}</p>}
                      <p className="mt-1 text-[10px] text-muted/70">{formatRelative(notification.createdAt)}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Link to="/account/profile" className="flex flex-col gap-1.5 rounded-xl border border-line bg-cream p-3.5 text-xs font-semibold hover:border-clay/40">
              <User size={16} className="text-clay" /> {t('nav.myProfile')}
            </Link>
            <Link to="/account/reviews" className="flex flex-col gap-1.5 rounded-xl border border-line bg-cream p-3.5 text-xs font-semibold hover:border-clay/40">
              <Star size={16} className="text-clay" /> {t('nav.reviews')}
            </Link>
            <Link to="/account/settings" className="flex flex-col gap-1.5 rounded-xl border border-line bg-cream p-3.5 text-xs font-semibold hover:border-clay/40">
              <Settings size={16} className="text-clay" /> {t('nav.settings')}
            </Link>
            {user?.isSeller ? (
              <Link to="/seller" className="flex flex-col gap-1.5 rounded-xl border border-clay/20 bg-clay/5 p-3.5 text-xs font-semibold text-clay-dark hover:bg-clay/10">
                <Store size={16} /> {t('nav.sellerSpace')}
              </Link>
            ) : (
              <Link to="/seller/listings/new" className="flex flex-col gap-1.5 rounded-xl border border-line bg-cream p-3.5 text-xs font-semibold hover:border-clay/40">
                <PenLine size={16} className="text-clay" /> {t('nav.addListing')}
              </Link>
            )}
          </div>
        </div>
      </div>
    </AccountLayout>
  );
}

/* ------------------------------------------------------------------ profile */

export function ProfilePage() {
  const { t, locale } = useI18n();
  const { user, refresh } = useAuth();
  const { notify } = useToast();
  const [form, setForm] = useState({
    fullName: user?.fullName ?? '',
    phone: user?.profile?.phone ?? '',
    bio: user?.profile?.bio ?? '',
    city: user?.profile?.city ?? '',
    wilaya: user?.profile?.wilaya ?? '',
    address: user?.profile?.address ?? '',
  });
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '');
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  usePageMeta({ title: t('account.profile') });

  useEffect(() => {
    if (user) {
      setForm({
        fullName: user.fullName,
        phone: user.profile?.phone ?? '',
        bio: user.profile?.bio ?? '',
        city: user.profile?.city ?? '',
        wilaya: user.profile?.wilaya ?? '',
        address: user.profile?.address ?? '',
      });
      setAvatarUrl(user.avatarUrl ?? '');
    }
  }, [user?.id]);

  const uploadAvatar = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const prepared = await compressImage(file, 600);
      const body = new FormData();
      body.append('file', prepared);
      const { url } = await api.post<{ url: string }>('/uploads', body);
      setAvatarUrl(url);
      notify(t('common.saved'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setUploading(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.patch('/auth/me', { ...form, avatarUrl, locale });
      await refresh();
      notify(t('account.profileSaved'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AccountLayout area="buyer" title={t('account.profile')} subtitle={t('account.dashboardSub')}>
      <div className="card p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-4">
          <Avatar name={form.fullName || user?.fullName || 'S'} src={avatarUrl || user?.avatarUrl} size={58} />
          <div>
            <p className="font-display text-lg text-ink">{user?.fullName}</p>
            <p className="text-xs text-muted">{user?.email}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <label htmlFor="profile-avatar" className="btn btn-outline btn-sm cursor-pointer">
                {uploading ? <Loader2 size={13} className="animate-spin" /> : <Camera size={13} />}
                {uploading ? t('account.uploading') : t('account.changePhoto')}
              </label>
              <input id="profile-avatar" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={uploadAvatar} disabled={uploading} />
              {avatarUrl && (
                <button type="button" onClick={() => setAvatarUrl('')} className="btn btn-ghost btn-sm text-clay">
                  <Trash2 size={13} /> {t('account.removePhoto')}
                </button>
              )}
            </div>
            <p className="mt-1.5 text-[10px] text-muted">{t('account.avatarNote')}</p>
          </div>
        </div>
        <form onSubmit={submit} className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="profile-name">{t('auth.fullName')}</label>
              <input id="profile-name" required minLength={2} className="input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="profile-phone">{t('auth.phone')}</label>
              <input id="profile-phone" className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0550 00 00 00" />
              <FieldError message={form.phone && !/^(\+213|0)[5-7]\d{8}$/.test(form.phone.replace(/\s/g, '')) ? 'Format : 05xx xx xx xx' : undefined} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="profile-city">{t('common.city')}</label>
              <input id="profile-city" className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="profile-wilaya">{t('common.wilaya')}</label>
              <select id="profile-wilaya" className="input" value={form.wilaya} onChange={(e) => setForm({ ...form, wilaya: e.target.value })}>
                <option value="">—</option>
                {WILAYAS.map((w) => (
                  <option key={w.code} value={w.name}>{locale === 'ar' ? w.nameAr : w.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="profile-address">{t('account.address')}</label>
            <input id="profile-address" className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="profile-bio">{t('account.bio')}</label>
            <textarea id="profile-bio" rows={3} className="input resize-none" maxLength={500} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
          </div>
          <button type="submit" disabled={busy} className="btn btn-primary">
            {busy ? t('common.saving') : t('common.save')}
          </button>
        </form>
      </div>
    </AccountLayout>
  );
}

/* ------------------------------------------------------------------ favorites */

export function FavoritesPage() {
  const { t } = useI18n();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  usePageMeta({ title: t('nav.favorites') });

  useEffect(() => {
    api
      .get<{ products: Product[] }>('/favorites')
      .then((data) => setProducts(data.products))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AccountLayout area="buyer" title={t('nav.favorites')} subtitle={t('account.dashboardSub')}>
      {loading ? (
        <PageLoader />
      ) : products.length === 0 ? (
        <EmptyState
          icon={<Heart size={22} />}
          title={t('account.favoritesEmpty')}
          action={<Link to="/products" className="btn btn-primary">{t('nav.products')}</Link>}
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </AccountLayout>
  );
}

/* ------------------------------------------------------------------ messages */

export function MessagesPage({ area = 'buyer' }: { area?: 'buyer' | 'seller' }) {
  const { t, formatRelative } = useI18n();
  const { user, refresh } = useAuth();
  const { notify } = useToast();
  const [params, setParams] = useSearchParams();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(params.get('c'));
  const [thread, setThread] = useState<{
    conversation: {
      id: string;
      product: { id: string; title: string; slug: string; price: number; image: string | null; status: string } | null;
      counterpart: { id: string; name: string; avatar: string | null; city: string | null; wilaya: string | null };
      messages: { id: string; body: string; isMine: boolean; createdAt: string; senderName: string | null }[];
    };
  } | null>(null);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  usePageMeta({ title: t('account.messages') });

  const loadConversations = () =>
    api.get<{ conversations: ConversationSummary[] }>('/conversations').then((data) => {
      setConversations(data.conversations);
      return data.conversations;
    });

  useEffect(() => {
    loadConversations()
      .then((list) => {
        const requested = params.get('c');
        const initial = requested && list.some((c) => c.id === requested) ? requested : list[0]?.id ?? null;
        setActiveId(initial);
      })
      .catch(() => setConversations([]))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!activeId) {
      setThread(null);
      return;
    }
    let cancelled = false;
    api
      .get<typeof thread>(`/conversations/${activeId}`)
      .then((data) => {
        if (cancelled) return;
        setThread(data);
        setParams({ c: activeId }, { replace: true });
        loadConversations();
        refresh();
        setTimeout(() => document.getElementById('message-end')?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 60);
      })
      .catch(() => !cancelled && setThread(null));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible' && activeId) {
        api.get<typeof thread>(`/conversations/${activeId}`).then(setThread).catch(() => undefined);
        loadConversations().catch(() => undefined);
      }
    }, 20000);
    return () => clearInterval(timer);
  }, [activeId]);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!body.trim() || !activeId) return;
    setSending(true);
    try {
      await api.post(`/conversations/${activeId}/messages`, { body: body.trim() });
      setBody('');
      const data = await api.get<typeof thread>(`/conversations/${activeId}`);
      setThread(data);
      loadConversations();
      setTimeout(() => document.getElementById('message-end')?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 60);
    } catch (error) {
      notify(error instanceof Error ? error.message : t('common.error'), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <AccountLayout area={area} title={t('account.messages')} subtitle={t('account.dashboardSub')}>
      {loading ? (
        <PageLoader />
      ) : conversations.length === 0 ? (
        <EmptyState icon={<MessageCircle size={22} />} title={t('account.messagesEmpty')} action={<Link to="/products" className="btn btn-primary">{t('nav.products')}</Link>} />
      ) : (
        <div className="grid overflow-hidden rounded-2xl border border-line bg-cream md:grid-cols-[18rem_1fr] md:min-h-[34rem]">
          <aside className={clsx('border-line md:border-e', activeId && 'hidden md:block')}>
            <div className="border-b border-line px-4 py-3">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">{t('account.messages')}</p>
            </div>
            <ul className="max-h-[26rem] overflow-y-auto md:max-h-[34rem]">
              {conversations.map((conversation) => (
                <li key={conversation.id}>
                  <button
                    type="button"
                    onClick={() => setActiveId(conversation.id)}
                    className={clsx('flex w-full gap-3 border-b border-line/60 p-3 text-start transition', activeId === conversation.id ? 'bg-sand/60' : 'hover:bg-paper')}
                  >
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-sand">
                      {conversation.product.image && <img src={conversation.product.image} alt="" className="h-full w-full object-cover" loading="lazy" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-bold text-ink">{conversation.counterpart.name}</p>
                        {conversation.unread > 0 && <span className="grid h-4 min-w-4 place-items-center rounded-full bg-clay px-1 text-[9px] font-bold text-cream">{conversation.unread}</span>}
                      </div>
                      <p className="truncate text-[11px] text-muted">{conversation.product.title}</p>
                      <p className="mt-0.5 truncate text-[10px] text-muted/80">{conversation.lastMessage}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          <section className={clsx('flex flex-col', !activeId && 'hidden md:flex')}>
            {!thread ? (
              <div className="grid flex-1 place-items-center p-6 text-sm text-muted">{t('account.selectConversation')}</div>
            ) : (
              <>
                <header className="flex items-center gap-3 border-b border-line bg-paper/50 px-3 py-2.5">
                  <button type="button" className="rounded-full p-1.5 text-muted hover:bg-sand md:hidden" onClick={() => setActiveId(null)} aria-label={t('common.back')}>
                    <ArrowRight size={17} className="rotate-180 rtl:rotate-0" />
                  </button>
                  {thread.conversation.product?.image && (
                    <img src={thread.conversation.product.image} alt="" className="h-9 w-9 rounded-lg object-cover" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-ink">{thread.conversation.counterpart.name}</p>
                    {thread.conversation.product && (
                      <Link to={`/product/${thread.conversation.product.slug}`} className="block truncate text-[10px] text-muted hover:text-clay">
                        {thread.conversation.product.title}
                      </Link>
                    )}
                  </div>
                  {thread.conversation.product && (
                    <Link to={`/product/${thread.conversation.product.slug}`} className="btn btn-outline btn-sm hidden sm:inline-flex">
                      {t('common.view')}
                    </Link>
                  )}
                </header>

                <div className="flex-1 space-y-3 overflow-y-auto bg-paper/30 p-4 md:max-h-[26rem]">
                  {thread.conversation.messages.map((message) => (
                    <div key={message.id} className={clsx('flex', message.isMine ? 'justify-end' : 'justify-start')}>
                      <div className={clsx('max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm', message.isMine ? 'bg-ink text-cream' : 'bg-cream text-ink')}>
                        <p className="whitespace-pre-line leading-relaxed">{message.body}</p>
                        <p className={clsx('mt-1 text-[9px]', message.isMine ? 'text-cream/50' : 'text-muted')}>{formatRelative(message.createdAt)}</p>
                      </div>
                    </div>
                  ))}
                  <div id="message-end" />
                </div>

                <form onSubmit={send} className="flex items-end gap-2 border-t border-line p-2.5">
                  <textarea
                    rows={1}
                    required
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        send(e);
                      }
                    }}
                    placeholder={t('account.typeMessage')}
                    className="input max-h-28 min-h-10 flex-1 resize-none py-2"
                    aria-label={t('account.typeMessage')}
                  />
                  <button type="submit" disabled={sending || !body.trim()} className="btn btn-primary !px-4" aria-label={t('common.send')}>
                    {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} className="rtl:-scale-x-100" />}
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      )}
      <p className="mt-3 text-[11px] text-muted">{user?.role === 'admin' ? 'Admin' : t('product.safetyBody')}</p>
    </AccountLayout>
  );
}

/* ------------------------------------------------------------------ purchases */

export function PurchasesPage() {
  const { t } = useI18n();
  const { notify } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [pendingReviews, setPendingReviews] = useState<{ orderId: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);
  usePageMeta({ title: t('nav.purchases') });

  const load = () => {
    setLoading(true);
    Promise.all([
      api.get<{ orders: Order[] }>('/orders', { side: 'buyer' }),
      api.get<{ pending: { orderId: string }[] }>('/reviews/pending').catch(() => ({ pending: [] })),
    ])
      .then(([orderData, pending]) => {
        setOrders(orderData.orders);
        setPendingReviews(pending.pending);
      })
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  return (
    <AccountLayout area="buyer" title={t('nav.purchases')} subtitle={t('account.dashboardSub')}>
      {loading ? (
        <PageLoader />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag size={22} />}
          title={t('account.purchasesEmpty')}
          action={<Link to="/products" className="btn btn-primary">{t('nav.products')}</Link>}
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              role="buyer"
              reviewable={pendingReviews.some((p) => p.orderId === order.id)}
              onReview={(o) => setReviewOrder(o)}
              onChanged={load}
            />
          ))}
        </div>
      )}
      <ReviewModal
        order={reviewOrder}
        open={Boolean(reviewOrder)}
        onClose={() => setReviewOrder(null)}
        onDone={() => {
          load();
          notify(t('order.reviewSubmitted'));
        }}
      />
    </AccountLayout>
  );
}

/* ------------------------------------------------------------------ reviews */

export function MyReviewsPage() {
  const { t, formatDate } = useI18n();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [pending, setPending] = useState<{ orderId: string; orderNumber: string; product: { title: string; slug: string; image: string | null } }[]>([]);
  const [loading, setLoading] = useState(true);
  usePageMeta({ title: t('nav.reviews') });

  useEffect(() => {
    Promise.all([
      api.get<{ reviews: Review[] }>('/reviews/mine').catch(() => ({ reviews: [] })),
      api.get<{ pending: typeof pending }>('/reviews/pending').catch(() => ({ pending: [] })),
    ])
      .then(([mine, waiting]) => {
        setReviews(mine.reviews);
        setPending(waiting.pending);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <AccountLayout area="buyer" title={t('nav.reviews')} subtitle={t('account.dashboardSub')}>
      {loading ? (
        <PageLoader />
      ) : (
        <div className="space-y-5">
          {pending.length > 0 && (
            <div className="card p-5">
              <h2 className="font-display text-lg text-ink">{t('account.pendingReviews')}</h2>
              <ul className="mt-3 space-y-2">
                {pending.map((item) => (
                  <li key={item.orderId} className="flex items-center gap-3 rounded-xl border border-clay/20 bg-clay/5 p-3">
                    <div className="h-10 w-10 overflow-hidden rounded-lg bg-sand">
                      {item.product.image && <img src={item.product.image} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-ink">{item.product.title}</p>
                      <p className="text-[10px] text-muted">{item.orderNumber}</p>
                    </div>
                    <Link to="/account/purchases" className="btn btn-primary btn-sm">
                      {t('account.leaveReview')}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {reviews.length === 0 ? (
            <EmptyState icon={<Star size={22} />} title={t('account.reviewsEmpty')} />
          ) : (
            <div className="space-y-3">
              {reviews.map((review) => (
                <div key={review.id} className="card p-5">
                  <div className="flex items-start gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-sand">
                      {review.product?.image && <img src={review.product.image} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {review.product?.slug ? (
                          <Link to={`/product/${review.product.slug}`} className="text-sm font-semibold text-ink hover:text-clay">
                            {review.product.title}
                          </Link>
                        ) : (
                          <p className="text-sm font-semibold text-ink">{review.product?.title}</p>
                        )}
                        <Stars value={review.rating} showValue={false} />
                      </div>
                      <p className="mt-0.5 text-[10px] text-muted">{formatDate(review.createdAt)}</p>
                      {review.comment && <p className="mt-2 text-sm leading-relaxed text-ink-soft">{review.comment}</p>}
                      {review.sellerResponse && (
                        <div className="mt-3 rounded-lg border-s-2 border-clay/40 bg-paper px-3 py-2">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-clay">{t('account.sellerResponse')}</p>
                          <p className="mt-1 text-xs text-ink-soft">{review.sellerResponse}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </AccountLayout>
  );
}

/* ------------------------------------------------------------------ settings */

export function SettingsPage() {
  const { t, locale, setLocale } = useI18n();
  const { user, refresh, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  usePageMeta({ title: t('account.settings') });

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (passwords.newPassword !== passwords.confirm) {
      setError(t('auth.passwordMismatch'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.post('/auth/me/password', { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword });
      setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
      notify(t('account.passwordChanged'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const deleteAccount = async () => {
    if (deleteConfirm !== 'SUPPRIMER') return;
    try {
      await api.delete('/auth/me');
      await logout();
      notify(t('common.deleted'));
      navigate('/');
    } catch (err) {
      notify(err instanceof Error ? err.message : t('common.error'), 'error');
    }
  };

  const saveLocale = async (code: typeof locale) => {
    setLocale(code);
    try {
      await api.patch('/auth/me', {
        fullName: user?.fullName,
        phone: user?.profile?.phone ?? undefined,
        bio: user?.profile?.bio ?? undefined,
        city: user?.profile?.city ?? undefined,
        wilaya: user?.profile?.wilaya ?? undefined,
        address: user?.profile?.address ?? undefined,
        locale: code,
      });
      refresh();
      notify(t('common.saved'));
    } catch {
      /* language is already stored locally */
    }
  };

  return (
    <AccountLayout area="buyer" title={t('account.settings')} subtitle={t('account.dashboardSub')}>
      <div className="space-y-5">
        <div className="card p-5">
          <h2 className="font-display text-lg text-ink">{t('account.preferences')}</h2>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted">{t('common.language')}</span>
            {(['fr', 'ar', 'en'] as const).map((code) => (
              <button key={code} type="button" onClick={() => saveLocale(code)} className={clsx('chip uppercase', locale === code && 'chip-active')}>
                {code}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-muted">
            {t('auth.email')}: <span className="font-semibold text-ink-soft">{user?.email}</span>
          </p>
        </div>

        <div className="card p-5">
          <h2 className="font-display text-lg text-ink">{t('account.changePassword')}</h2>
          <form onSubmit={changePassword} className="mt-3 space-y-3">
            {error && <Alert tone="danger">{error}</Alert>}
            <div>
              <label className="label" htmlFor="current-password">{t('account.currentPassword')}</label>
              <input id="current-password" type="password" required className="input" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} autoComplete="current-password" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="new-password">{t('account.newPassword')}</label>
                <input id="new-password" type="password" required minLength={8} className="input" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} autoComplete="new-password" />
              </div>
              <div>
                <label className="label" htmlFor="confirm-password">{t('auth.confirmPassword')}</label>
                <input id="confirm-password" type="password" required minLength={8} className="input" value={passwords.confirm} onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })} autoComplete="new-password" />
              </div>
            </div>
            <button type="submit" disabled={busy} className="btn btn-primary">
              {busy ? t('common.saving') : t('account.changePassword')}
            </button>
          </form>
        </div>

        <div className="card border-clay/25 p-5">
          <h2 className="font-display text-lg text-clay-dark">{t('account.deleteAccount')}</h2>
          <p className="mt-1 text-sm text-muted">{t('account.deleteWarning')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              className="input max-w-xs"
              placeholder={t('account.deleteConfirm')}
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              aria-label={t('account.deleteConfirm')}
            />
            <button type="button" disabled={deleteConfirm !== 'SUPPRIMER'} onClick={deleteAccount} className="btn btn-danger">
              <Trash2 size={15} /> {t('account.deleteAccount')}
            </button>
          </div>
        </div>
      </div>
    </AccountLayout>
  );
}
