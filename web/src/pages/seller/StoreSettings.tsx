import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, Save, Store as StoreIcon } from 'lucide-react';
import { api, type Store } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useI18n } from '../../lib/i18n';
import { asset } from '../../lib/asset';
import { useToast } from '../../lib/toast';
import { compressImage } from '../../lib/image';
import { AccountLayout } from '../../components/AccountLayout';
import { Alert, PageLoader } from '../../components/ui';
import { WILAYAS } from '../../../../shared/constants';
import { usePageMeta } from '../../lib/seo';

export default function StoreSettingsPage() {
  const { t, locale } = useI18n();
  const { refresh } = useAuth();
  const { notify } = useToast();
  const [store, setStore] = useState<Store | null>(null);
  const [form, setForm] = useState({ name: '', description: '', city: '', wilaya: '', phone: '', email: '', responseTime: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<'logo' | 'cover' | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  usePageMeta({ title: t('seller.storeSettings') });

  useEffect(() => {
    api
      .get<{ store: Store }>('/seller/store')
      .then((data) => {
        setStore(data.store);
        setForm({
          name: data.store.name,
          description: data.store.description ?? '',
          city: data.store.city ?? '',
          wilaya: data.store.wilaya ?? '',
          phone: data.store.phone ?? '',
          email: data.store.email ?? '',
          responseTime: data.store.responseTime ?? '',
        });
      })
      .catch(() => setError(t('error.body')))
      .finally(() => setLoading(false));
  }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.patch('/seller/store', { ...form, description: form.description || undefined, phone: form.phone || undefined, email: form.email || undefined, responseTime: form.responseTime || undefined });
      notify(t('common.saved'));
      refresh();
      const data = await api.get<{ store: Store }>('/seller/store');
      setStore(data.store);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  const upload = async (file: File | undefined, kind: 'logo' | 'cover') => {
    if (!file) return;
    setUploading(kind);
    setError(null);
    try {
      const prepared = await compressImage(file, kind === 'logo' ? 600 : 1600);
      const data = new FormData();
      data.append('file', prepared);
      const result = await api.post<{ url: string }>('/uploads', data);
      await api.patch('/seller/store', {
        ...form,
        description: form.description || undefined,
        [kind === 'logo' ? 'logoUrl' : 'coverUrl']: result.url,
      });
      const refreshed = await api.get<{ store: Store }>('/seller/store');
      setStore(refreshed.store);
      notify(t('common.saved'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setUploading(null);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <AccountLayout area="seller" title={t('seller.storeSettings')} subtitle={t('seller.storeSettingsSub')}>
      {error && <Alert tone="danger" className="mb-4">{error}</Alert>}
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <form onSubmit={save} className="card space-y-4 p-5">
          <div>
            <label className="label" htmlFor="store-name">{t('seller.storeName')}</label>
            <input id="store-name" required minLength={2} maxLength={60} className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="store-description">{t('seller.storeDescription')}</label>
            <textarea id="store-description" rows={4} maxLength={800} className="input resize-none" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="store-city">{t('common.city')}</label>
              <input id="store-city" required className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="store-wilaya">{t('common.wilaya')}</label>
              <select id="store-wilaya" required className="input" value={form.wilaya} onChange={(e) => setForm({ ...form, wilaya: e.target.value })}>
                <option value="">—</option>
                {WILAYAS.map((w) => (
                  <option key={w.code} value={w.name}>{locale === 'ar' ? w.nameAr : w.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="store-phone">{t('auth.phone')}</label>
              <input id="store-phone" className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0550 00 00 00" />
            </div>
            <div>
              <label className="label" htmlFor="store-email">{t('auth.email')}</label>
              <input id="store-email" type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="store-response">{t('store.responseTime')}</label>
            <select id="store-response" className="input" value={form.responseTime} onChange={(e) => setForm({ ...form, responseTime: e.target.value })}>
              <option value="">—</option>
              {[
                ['1h', 'Moins d’une heure'],
                ['24h', 'Sous 24 heures'],
                ['48h', 'Sous 48 heures'],
                ['72h', 'Sous 72 heures'],
              ].map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <button type="submit" disabled={saving} className="btn btn-primary">
            <Save size={15} /> {saving ? t('common.saving') : t('common.save')}
          </button>
        </form>

        <div className="space-y-4">
          <div className="card overflow-hidden">
            <div className="relative h-32 bg-ink">
              {store?.coverUrl ? (
                <img src={store.coverUrl} alt="" className="h-full w-full object-cover opacity-80" />
              ) : (
                <img src={asset('/media/products/p12.webp')} alt="" className="h-full w-full object-cover opacity-40" />
              )}
              <button
                type="button"
                onClick={() => coverInput.current?.click()}
                disabled={uploading !== null}
                className="absolute end-2 top-2 inline-flex items-center gap-1 rounded-full bg-cream/90 px-2.5 py-1 text-[10px] font-semibold text-ink hover:bg-cream"
              >
                {uploading === 'cover' ? <Loader2 size={11} className="animate-spin" /> : <ImagePlus size={11} />} {t('listing.cover')}
              </button>
            </div>
            <div className="relative p-4 pt-0">
              <div className="-mt-8 flex items-end gap-3">
                <div className="grid h-16 w-16 place-items-center overflow-hidden rounded-xl border-4 border-cream bg-sand text-clay">
                  {store?.logoUrl ? <img src={store.logoUrl} alt="" className="h-full w-full object-cover" /> : <StoreIcon size={24} />}
                </div>
                <button
                  type="button"
                  onClick={() => logoInput.current?.click()}
                  disabled={uploading !== null}
                  className="mb-1 inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-[10px] font-semibold text-ink-soft hover:border-clay"
                >
                  {uploading === 'logo' ? <Loader2 size={11} className="animate-spin" /> : <ImagePlus size={11} />} {t('listing.logo')}
                </button>
              </div>
              <p className="mt-2 font-display text-lg font-semibold text-ink">{store?.name}</p>
              <p className="text-xs text-muted">{store?.city}, {store?.wilaya}</p>
              <div className="mt-2 flex gap-3 text-[11px] text-muted">
                <span>{store?.stats?.active ?? 0} {t('seller.status.active').toLowerCase()}</span>
                <span>·</span>
                <span>{store?.ratingCount ?? 0} {t('store.reviews').toLowerCase()}</span>
              </div>
              {store?.slug && (
                <a href={`/store/${store.slug}`} className="mt-2 inline-block text-[11px] font-semibold text-clay hover:underline">
                  /store/{store.slug}
                </a>
              )}
            </div>
          </div>
          <input ref={logoInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0], 'logo')} />
          <input ref={coverInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0], 'cover')} />
          <Alert tone="info">{t('listing.imagesHint')}</Alert>
        </div>
      </div>
    </AccountLayout>
  );
}
