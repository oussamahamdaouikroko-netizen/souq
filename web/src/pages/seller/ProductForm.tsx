import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ImagePlus, Loader2, Save, Star, Trash2, UploadCloud } from 'lucide-react';
import clsx from 'clsx';
import { api, ApiError, type Product } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useCatalog } from '../../lib/catalog';
import { useI18n } from '../../lib/i18n';
import { useToast } from '../../lib/toast';
import { compressImage } from '../../lib/image';
import { Alert, ConditionBadge, FieldError, PageLoader } from '../../components/ui';
import { CategoryIcon } from '../../components/CategoryIcon';
import { CONDITIONS, CONDITION_LABELS, WILAYAS, MAX_UPLOAD_BYTES, type Condition } from '../../../../shared/constants';
import { usePageMeta } from '../../lib/seo';

interface FormState {
  title: string;
  description: string;
  categoryId: string;
  subcategoryId: string;
  price: string;
  isNegotiable: boolean;
  condition: Condition;
  brand: string;
  city: string;
  wilaya: string;
  contactPreference: 'chat' | 'phone' | 'both';
  videoUrl: string;
}

const initialState: FormState = {
  title: '',
  description: '',
  categoryId: '',
  subcategoryId: '',
  price: '',
  isNegotiable: false,
  condition: 'good',
  brand: '',
  city: '',
  wilaya: '',
  contactPreference: 'chat',
  videoUrl: '',
};

export default function ProductFormPage() {
  const { id } = useParams();
  const editMode = Boolean(id);
  const { t, locale, formatPrice, localizedName } = useI18n();
  const { user } = useAuth();
  const { categories } = useCatalog();
  const { notify } = useToast();
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<FormState>({
    ...initialState,
    city: user?.profile?.city ?? '',
    wilaya: user?.profile?.wilaya ?? '',
  });
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(editMode);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);

  usePageMeta({ title: editMode ? t('seller.editListing') : t('seller.newListing') });

  useEffect(() => {
    if (!editMode || !id) return;
    api
      .get<{ product: Product }>(`/products/${id}`)
      .then(({ product }) => {
        if (!product.canEdit) {
          setError(t('forbidden.body'));
          return;
        }
        setForm({
          title: product.title,
          description: product.description,
          categoryId: product.category.id,
          subcategoryId: product.subcategory?.id ?? '',
          price: String(product.price),
          isNegotiable: product.isNegotiable,
          condition: product.condition as Condition,
          brand: product.brand ?? '',
          city: product.city,
          wilaya: product.wilaya,
          contactPreference: product.contactPreference as FormState['contactPreference'],
          videoUrl: '',
        });
        setImages(product.images.map((img) => img.url));
      })
      .catch((err) => setError(err instanceof ApiError && err.status === 404 ? t('notFound.body') : t('error.body')))
      .finally(() => setLoading(false));
  }, [editMode, id]);

  const selectedCategory = useMemo(() => categories.find((c) => c.id === form.categoryId), [categories, form.categoryId]);
  const set = (patch: Partial<FormState>) => setForm((prev) => ({ ...prev, ...patch }));

  const uploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImageError(null);
    const remaining = 8 - images.length;
    if (remaining <= 0) {
      setImageError(t('listing.imagesHint'));
      return;
    }
    setUploading(true);
    try {
      const list = Array.from(files).slice(0, remaining);
      for (const file of list) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          setImageError(t('listing.imageType'));
          continue;
        }
        if (file.size > MAX_UPLOAD_BYTES) {
          setImageError(t('listing.imageTooLarge'));
          continue;
        }
        let prepared = file;
        try {
          prepared = await compressImage(file);
        } catch {
          /* fall back to original */
        }
        const data = new FormData();
        data.append('file', prepared);
        const result = await api.post<{ url: string }>('/uploads', data);
        setImages((prev) => [...prev, result.url].slice(0, 8));
      }
    } catch (err) {
      setImageError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const submit = async (status: 'active' | 'draft') => {
    setError(null);
    if (!form.title.trim() || !form.description.trim() || !form.categoryId || !form.price || !form.city || !form.wilaya) {
      setError(t('common.required'));
      return;
    }
    if (images.length === 0) {
      setError(t('listing.requiredImages'));
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        categoryId: form.categoryId,
        subcategoryId: form.subcategoryId || undefined,
        price: Number(form.price),
        isNegotiable: form.isNegotiable,
        condition: form.condition,
        brand: form.brand || undefined,
        city: form.city.trim(),
        wilaya: form.wilaya,
        contactPreference: form.contactPreference,
        images: images.map((url) => ({ url })),
        videoUrl: form.videoUrl || undefined,
        status,
      };
      if (editMode && id) {
        await api.patch(`/products/${id}`, payload);
        notify(t('listing.updated'));
        navigate('/seller/listings');
      } else {
        await api.post('/products', payload);
        notify(status === 'draft' ? t('listing.draftSaved') : t('listing.published'));
        navigate(status === 'draft' ? '/seller/listings?status=draft' : '/seller/listings');
      }
    } catch (err) {
      if (err instanceof ApiError && Array.isArray(err.details)) {
        setError((err.details as { message: string }[]).map((d) => d.message).join(' · '));
      } else {
        setError(err instanceof Error ? err.message : t('common.error'));
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="container-page py-8 md:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/seller/listings" className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-clay">
            <ArrowLeft size={13} className="rtl:rotate-180" /> {t('seller.listings')}
          </Link>
          <h1 className="h-display text-2xl text-ink sm:text-3xl">{editMode ? t('seller.editListing') : t('seller.newListing')}</h1>
          <p className="mt-1 text-sm text-muted">{t('seller.listingsSub')}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" disabled={saving || uploading} onClick={() => submit('draft')} className="btn btn-outline">
            <Save size={15} /> {t('listing.saveDraft')}
          </button>
          <button type="button" disabled={saving || uploading} onClick={() => submit('active')} className="btn btn-primary">
            {saving ? <Loader2 size={15} className="animate-spin" /> : <UploadCloud size={15} />}
            {editMode ? t('listing.update') : t('listing.publish')}
          </button>
        </div>
      </div>

      {error && <Alert tone="danger" className="mb-4">{error}</Alert>}

      <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <div className="space-y-5">
          <section className="card p-5">
            <h2 className="font-display text-lg text-ink">{t('product.details')}</h2>
            <div className="mt-4 space-y-4">
              <div>
                <label className="label" htmlFor="listing-title">{t('listing.title')} *</label>
                <input id="listing-title" className="input" maxLength={120} value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Fauteuil scandinave en teck — 1962" />
                <p className="mt-1 text-end text-[10px] text-muted">{t('listing.charCount', { n: form.title.length })} / 120</p>
              </div>
              <div>
                <label className="label" htmlFor="listing-description">{t('listing.description')} *</label>
                <textarea id="listing-description" rows={6} className="input resize-none" maxLength={4000} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="Décrivez l’objet, son état, ses dimensions, son histoire…" />
                <p className="mt-1 text-end text-[10px] text-muted">{t('listing.charCount', { n: form.description.length })} / 4000</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="listing-category">{t('listing.category')} *</label>
                  <select id="listing-category" className="input" value={form.categoryId} onChange={(e) => set({ categoryId: e.target.value, subcategoryId: '' })}>
                    <option value="">—</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>{localizedName(cat.name)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="listing-subcategory">{t('listing.subcategory')}</label>
                  <select id="listing-subcategory" className="input" value={form.subcategoryId} onChange={(e) => set({ subcategoryId: e.target.value })} disabled={!selectedCategory}>
                    <option value="">—</option>
                    {selectedCategory?.subcategories.map((sub) => (
                      <option key={sub.id} value={sub.id}>{localizedName(sub.name)}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="listing-condition">{t('listing.condition')} *</label>
                  <select id="listing-condition" className="input" value={form.condition} onChange={(e) => set({ condition: e.target.value as Condition })}>
                    {CONDITIONS.map((condition) => (
                      <option key={condition} value={condition}>{CONDITION_LABELS[condition][locale as 'fr' | 'ar' | 'en']}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="listing-brand">{t('listing.brand')}</label>
                  <input id="listing-brand" className="input" maxLength={60} value={form.brand} onChange={(e) => set({ brand: e.target.value })} />
                </div>
              </div>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="font-display text-lg text-ink">{t('listing.images')} *</h2>
            <p className="mt-1 text-xs text-muted">{t('listing.imagesHint')}</p>
            {imageError && <p className="mt-2 text-xs font-medium text-clay-dark">{imageError}</p>}
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {images.map((url, index) => (
                <div key={url} className={clsx('group relative aspect-square overflow-hidden rounded-xl border-2 bg-sand', index === 0 ? 'border-clay' : 'border-transparent')}>
                  <img src={url} alt="" className="h-full w-full object-cover" />
                  {index === 0 && <span className="absolute start-1.5 top-1.5 rounded bg-clay px-1.5 py-0.5 text-[9px] font-bold uppercase text-cream">{t('listing.preview')}</span>}
                  <div className="absolute inset-x-1 bottom-1 flex justify-between gap-1 opacity-0 transition group-hover:opacity-100">
                    {index !== 0 && (
                      <button
                        type="button"
                        onClick={() => setImages((prev) => [prev[index], ...prev.filter((_, i) => i !== index)])}
                        className="grid h-6 w-6 place-items-center rounded-full bg-cream/90 text-ink hover:text-clay"
                        aria-label={t('listing.preview')}
                        title={t('listing.preview')}
                      >
                        <Star size={12} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== index))}
                      className="ms-auto grid h-6 w-6 place-items-center rounded-full bg-cream/90 text-clay hover:bg-cream"
                      aria-label={t('common.delete')}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
              {images.length < 8 && (
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  disabled={uploading}
                  className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-line text-muted transition hover:border-clay hover:text-clay disabled:opacity-60"
                >
                  {uploading ? <Loader2 size={20} className="animate-spin" /> : <ImagePlus size={20} />}
                  <span className="px-1 text-center text-[10px] font-medium leading-tight">{uploading ? t('listing.uploading') : t('listing.addImage')}</span>
                </button>
              )}
            </div>
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => uploadFiles(e.target.files)} />
            <p className="mt-2 text-[10px] text-muted">{images.length} / 8</p>
          </section>

          <section className="card p-5">
            <h2 className="font-display text-lg text-ink">{t('common.price')} & {t('product.location')}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="listing-price">{t('listing.price')} *</label>
                <input id="listing-price" type="number" min={50} step={100} className="input" value={form.price} onChange={(e) => set({ price: e.target.value })} placeholder="25000" />
                <FieldError message={form.price && Number(form.price) < 50 ? '50 DA minimum' : undefined} />
              </div>
              <label className="flex cursor-pointer items-center gap-2 self-end pb-2 text-xs font-medium text-ink-soft">
                <input type="checkbox" className="accent-[#b1502c]" checked={form.isNegotiable} onChange={(e) => set({ isNegotiable: e.target.checked })} />
                {t('listing.negotiable')}
              </label>
              <div>
                <label className="label" htmlFor="listing-city">{t('listing.city')} *</label>
                <input id="listing-city" className="input" value={form.city} onChange={(e) => set({ city: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="listing-wilaya">{t('listing.wilaya')} *</label>
                <select id="listing-wilaya" className="input" value={form.wilaya} onChange={(e) => set({ wilaya: e.target.value })}>
                  <option value="">—</option>
                  {WILAYAS.map((w) => (
                    <option key={w.code} value={w.name}>{locale === 'ar' ? w.nameAr : w.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="listing-contact">{t('listing.contactPreference')}</label>
                <select id="listing-contact" className="input" value={form.contactPreference} onChange={(e) => set({ contactPreference: e.target.value as FormState['contactPreference'] })}>
                  <option value="chat">{t('listing.contact.chat')}</option>
                  <option value="phone">{t('listing.contact.phone')}</option>
                  <option value="both">{t('listing.contact.both')}</option>
                </select>
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-36 lg:self-start">
          <div className="card overflow-hidden">
            <div className="relative aspect-[4/3] bg-sand">
              {images[0] ? <img src={images[0]} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-xs text-muted">{t('listing.images')}</div>}
              <span className="absolute start-2.5 top-2.5"><ConditionBadge condition={form.condition} /></span>
            </div>
            <div className="p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{selectedCategory ? localizedName(selectedCategory.name) : t('listing.category')}</p>
              <h3 className="mt-1 line-clamp-2 font-display text-base font-semibold text-ink">{form.title || t('listing.title')}</h3>
              <p className="mt-2 font-display text-xl font-semibold text-ink">{form.price ? formatPrice(Number(form.price) || 0) : formatPrice(0)}</p>
              <p className="mt-1 text-[11px] text-muted">{form.city || '—'}, {form.wilaya || '—'}</p>
              {form.isNegotiable && <span className="badge badge-olive mt-2">{t('product.negotiable')}</span>}
            </div>
          </div>

          <div className="card p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">{t('seller.store')}</p>
            <div className="mt-2 flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-ink text-xs font-bold text-cream">
                <CategoryIcon name={selectedCategory?.icon} size={16} />
              </span>
              <div>
                <p className="text-xs font-semibold text-ink">{user?.fullName}</p>
                <p className="text-[10px] text-muted">{t('listing.published')}</p>
              </div>
            </div>
          </div>

          <Alert tone="info">{t('product.safetyBody')}</Alert>
        </aside>
      </div>
    </div>
  );
}
