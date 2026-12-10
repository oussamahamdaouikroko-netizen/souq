import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, FolderTree, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, type Category, type Subcategory } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useToast } from '../../lib/toast';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert, EmptyState, Modal, PageLoader } from '../../components/ui';
import { CategoryIcon } from '../../components/CategoryIcon';
import { usePageMeta } from '../../lib/seo';

const ICON_KEYS = ['smartphone', 'shirt', 'armchair', 'car', 'landmark', 'book-open', 'dumbbell', 'palette', 'baby', 'wrench', 'guitar', 'utensils'];

interface CategoryForm {
  id?: string;
  nameEn: string;
  nameFr: string;
  nameAr: string;
  icon: string;
  sortOrder: string;
  isActive: boolean;
}

const blankCategory: CategoryForm = { nameEn: '', nameFr: '', nameAr: '', icon: 'landmark', sortOrder: '10', isActive: true };

export default function AdminCategoriesPage() {
  const { t, locale } = useI18n();
  const { notify } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [catForm, setCatForm] = useState<CategoryForm | null>(null);
  const [subForm, setSubForm] = useState<{ id?: string; categoryId: string; nameEn: string; nameFr: string; nameAr: string; sortOrder: string; isActive: boolean } | null>(null);
  const [deleting, setDeleting] = useState<{ kind: 'category' | 'subcategory'; item: Category | Subcategory } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  usePageMeta({ title: t('admin.categories') });

  const load = () => {
    setLoading(true);
    api
      .get<{ categories: Category[] }>('/admin/categories')
      .then((data) => setCategories(data.categories))
      .catch(() => setCategories([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const saveCategory = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!catForm) return;
    setBusy(true);
    setError(null);
    try {
      const body = {
        nameEn: catForm.nameEn,
        nameFr: catForm.nameFr,
        nameAr: catForm.nameAr,
        icon: catForm.icon || undefined,
        sortOrder: Number(catForm.sortOrder) || 0,
        isActive: catForm.isActive,
      };
      if (catForm.id) await api.patch(`/admin/categories/${catForm.id}`, body);
      else await api.post('/admin/categories', body);
      notify(t('common.saved'));
      setCatForm(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const saveSubcategory = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!subForm) return;
    setBusy(true);
    setError(null);
    try {
      const body = {
        categoryId: subForm.categoryId,
        nameEn: subForm.nameEn,
        nameFr: subForm.nameFr,
        nameAr: subForm.nameAr,
        sortOrder: Number(subForm.sortOrder) || 0,
        isActive: subForm.isActive,
      };
      if (subForm.id) await api.patch(`/admin/subcategories/${subForm.id}`, body);
      else await api.post('/admin/subcategories', body);
      notify(t('common.saved'));
      setSubForm(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setError(null);
    try {
      const path = deleting.kind === 'category' ? `/admin/categories/${deleting.item.id}` : `/admin/subcategories/${deleting.item.id}`;
      await api.delete(path);
      notify(t('common.deleted'));
      setDeleting(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  return (
    <AdminLayout
      title={t('admin.categories')}
      subtitle={t('admin.categoriesSub')}
      action={
        <button type="button" onClick={() => { setError(null); setCatForm({ ...blankCategory }); }} className="btn btn-primary btn-sm">
          <Plus size={14} /> {t('admin.newCategory')}
        </button>
      }
    >
      {error && !catForm && !subForm && <Alert tone="danger" className="mb-4">{error}</Alert>}
      {loading ? (
        <PageLoader />
      ) : categories.length === 0 ? (
        <EmptyState icon={<FolderTree size={22} />} title={t('admin.noCategories')} />
      ) : (
        <div className="space-y-2">
          {categories.map((category) => (
            <article key={category.id} className="card overflow-hidden">
              <div className="flex flex-wrap items-center gap-3 p-3.5">
                <button type="button" onClick={() => setExpanded(expanded === category.id ? null : category.id)} className="grid h-8 w-8 place-items-center rounded-lg bg-sand text-clay" aria-label={t('common.view')}>
                  {expanded === category.id ? <ChevronDown size={15} /> : <ChevronRight size={15} className="rtl:rotate-180" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                    {locale === 'ar' ? category.name.ar : locale === 'en' ? category.name.en : category.name.fr}
                    {!category.isActive && <span className="badge badge-sand">{t('admin.inactive')}</span>}
                  </p>
                  <p className="text-[10px] text-muted">
                    /{category.slug} · {category.productCount} {t('seller.listings').toLowerCase()} · {category.subcategories.length} {t('admin.subcategories').toLowerCase()}
                  </p>
                </div>
                <span className="grid h-9 w-9 place-items-center rounded-full bg-paper text-ink-soft"><CategoryIcon name={category.icon} size={16} /></span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setCatForm({
                        id: category.id,
                        nameEn: category.name.en,
                        nameFr: category.name.fr,
                        nameAr: category.name.ar,
                        icon: category.icon ?? 'landmark',
                        sortOrder: String(category.sortOrder),
                        isActive: category.isActive ?? true,
                      });
                    }}
                    className="btn btn-cream btn-sm"
                    title={t('common.edit')}
                  >
                    <Pencil size={13} />
                  </button>
                  <button type="button" onClick={() => setDeleting({ kind: 'category', item: category })} className="btn btn-cream btn-sm !text-clay" title={t('common.delete')}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
              {expanded === category.id && (
                <div className="border-t border-line bg-paper/40 p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">{t('admin.subcategories')}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setSubForm({ categoryId: category.id, nameEn: '', nameFr: '', nameAr: '', sortOrder: '10', isActive: true });
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-clay hover:underline"
                    >
                      <Plus size={12} /> {t('admin.newSubcategory')}
                    </button>
                  </div>
                  {category.subcategories.length === 0 ? (
                    <p className="text-xs text-muted">{t('admin.noSubcategories')}</p>
                  ) : (
                    <ul className="divide-y divide-line/60">
                      {category.subcategories.map((sub) => (
                        <li key={sub.id} className="flex items-center gap-2 py-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-ink-soft">
                              {locale === 'ar' ? sub.name.ar : locale === 'en' ? sub.name.en : sub.name.fr}
                              {sub.isActive === false && <span className="badge badge-sand ms-1.5">{t('admin.inactive')}</span>}
                            </p>
                            <p className="text-[10px] text-muted">{sub.productCount ?? 0} {t('seller.listings').toLowerCase()}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setError(null);
                              setSubForm({
                                id: sub.id,
                                categoryId: category.id,
                                nameEn: sub.name.en,
                                nameFr: sub.name.fr,
                                nameAr: sub.name.ar,
                                sortOrder: String(sub.sortOrder),
                                isActive: sub.isActive ?? true,
                              });
                            }}
                            className="rounded p-1 text-muted hover:text-clay"
                            aria-label={t('common.edit')}
                          >
                            <Pencil size={12} />
                          </button>
                          <button type="button" onClick={() => setDeleting({ kind: 'subcategory', item: sub })} className="rounded p-1 text-muted hover:text-clay" aria-label={t('common.delete')}>
                            <Trash2 size={12} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <Modal open={Boolean(catForm)} onClose={() => setCatForm(null)} title={catForm?.id ? t('admin.editCategory') : t('admin.newCategory')}>
        {catForm && (
          <form onSubmit={saveCategory} className="space-y-3">
            {error && <Alert tone="danger">{error}</Alert>}
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="cat-en">English</label>
                <input id="cat-en" required className="input" value={catForm.nameEn} onChange={(e) => setCatForm({ ...catForm, nameEn: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="cat-fr">Français</label>
                <input id="cat-fr" required className="input" value={catForm.nameFr} onChange={(e) => setCatForm({ ...catForm, nameFr: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="cat-ar">العربية</label>
                <input id="cat-ar" required dir="rtl" className="input" value={catForm.nameAr} onChange={(e) => setCatForm({ ...catForm, nameAr: e.target.value })} />
              </div>
            </div>
            <div>
              <p className="label">{t('admin.icon')}</p>
              <div className="flex flex-wrap gap-1.5">
                {ICON_KEYS.map((icon) => (
                  <button
                    key={icon}
                    type="button"
                    onClick={() => setCatForm({ ...catForm, icon })}
                    className={`grid h-9 w-9 place-items-center rounded-lg border ${catForm.icon === icon ? 'border-clay bg-clay/10 text-clay' : 'border-line bg-cream text-muted hover:border-clay/40'}`}
                    aria-label={icon}
                  >
                    <CategoryIcon name={icon} size={15} />
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="cat-sort">{t('admin.sortOrder')}</label>
                <input id="cat-sort" type="number" min={0} className="input" value={catForm.sortOrder} onChange={(e) => setCatForm({ ...catForm, sortOrder: e.target.value })} />
              </div>
              <label className="flex cursor-pointer items-center gap-2 self-end pb-2 text-xs font-medium text-ink-soft">
                <input type="checkbox" className="accent-[#b1502c]" checked={catForm.isActive} onChange={(e) => setCatForm({ ...catForm, isActive: e.target.checked })} />
                {t('admin.active')}
              </label>
            </div>
            <button type="submit" disabled={busy} className="btn btn-primary btn-block">{busy ? t('common.saving') : t('common.save')}</button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(subForm)} onClose={() => setSubForm(null)} title={subForm?.id ? t('admin.editSubcategory') : t('admin.newSubcategory')}>
        {subForm && (
          <form onSubmit={saveSubcategory} className="space-y-3">
            {error && <Alert tone="danger">{error}</Alert>}
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="sub-en">English</label>
                <input id="sub-en" required className="input" value={subForm.nameEn} onChange={(e) => setSubForm({ ...subForm, nameEn: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="sub-fr">Français</label>
                <input id="sub-fr" required className="input" value={subForm.nameFr} onChange={(e) => setSubForm({ ...subForm, nameFr: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="sub-ar">العربية</label>
                <input id="sub-ar" required dir="rtl" className="input" value={subForm.nameAr} onChange={(e) => setSubForm({ ...subForm, nameAr: e.target.value })} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="sub-sort">{t('admin.sortOrder')}</label>
                <input id="sub-sort" type="number" min={0} className="input" value={subForm.sortOrder} onChange={(e) => setSubForm({ ...subForm, sortOrder: e.target.value })} />
              </div>
              <label className="flex cursor-pointer items-center gap-2 self-end pb-2 text-xs font-medium text-ink-soft">
                <input type="checkbox" className="accent-[#b1502c]" checked={subForm.isActive} onChange={(e) => setSubForm({ ...subForm, isActive: e.target.checked })} />
                {t('admin.active')}
              </label>
            </div>
            <button type="submit" disabled={busy} className="btn btn-primary btn-block">{busy ? t('common.saving') : t('common.save')}</button>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title={t('common.delete')}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setDeleting(null)}>{t('common.cancel')}</button>
            <button type="button" className="btn btn-danger btn-sm" onClick={remove}>{t('common.delete')}</button>
          </>
        }
      >
        {error && <Alert tone="danger">{error}</Alert>}
        <p className="mt-2 text-sm text-ink-soft">{t('admin.deleteCategoryHint')}</p>
      </Modal>
    </AdminLayout>
  );
}
