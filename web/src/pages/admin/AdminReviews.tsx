import { useEffect, useState } from 'react';
import { Eye, EyeOff, Star } from 'lucide-react';
import { api, type Pagination, type Review } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useToast } from '../../lib/toast';
import { AdminLayout } from '../../components/AdminLayout';
import { EmptyState, PageLoader, Pagination as Pager, Stars, Tabs } from '../../components/ui';
import { usePageMeta } from '../../lib/seo';

interface AdminReview extends Review {
  buyer?: string | null;
  seller?: string | null;
}

const TABS = [
  { key: '', label: 'admin.all' },
  { key: 'published', label: 'admin.published' },
  { key: 'hidden', label: 'admin.hidden' },
];

export default function AdminReviewsPage() {
  const { t, formatDate } = useI18n();
  const { notify } = useToast();
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  usePageMeta({ title: t('admin.reviews') });

  const load = () => {
    setLoading(true);
    api
      .get<{ reviews: AdminReview[]; pagination: Pagination }>('/admin/reviews', { status: status || undefined, page, limit: 20 })
      .then((data) => {
        setReviews(data.reviews);
        setPagination(data.pagination);
      })
      .catch(() => setReviews([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, [status, page]);

  const toggle = async (review: AdminReview) => {
    try {
      await api.patch(`/admin/reviews/${review.id}`, { status: review.status === 'hidden' ? 'published' : 'hidden' });
      notify(t('common.saved'));
      load();
    } catch (error) {
      notify(error instanceof Error ? error.message : t('common.error'), 'error');
    }
  };

  return (
    <AdminLayout title={t('admin.reviews')} subtitle={t('admin.reviewsSub')}>
      <div className="mb-4">
        <Tabs
          tabs={TABS.map((tab) => ({ key: tab.key, label: t(tab.label as 'admin.all') }))}
          active={status}
          onChange={(next) => {
            setStatus(next);
            setPage(1);
          }}
        />
      </div>
      {loading ? (
        <PageLoader />
      ) : reviews.length === 0 ? (
        <EmptyState icon={<Star size={22} />} title={t('admin.noReviews')} />
      ) : (
        <div className="space-y-3">
          {reviews.map((review) => (
            <article key={review.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Stars value={review.rating} showValue={false} size={13} />
                    <span className={`badge ${review.status === 'hidden' ? 'badge-sand' : 'badge-olive'}`}>
                      {review.status === 'hidden' ? t('admin.hidden') : t('admin.published')}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted">
                    {review.buyer ?? '—'} → {review.seller ?? '—'} · {formatDate(review.createdAt)}
                  </p>
                  <p className="text-[11px] font-medium text-ink-soft">{review.product?.title}</p>
                </div>
                <button type="button" onClick={() => toggle(review)} className="btn btn-outline btn-sm">
                  {review.status === 'hidden' ? <><Eye size={13} /> {t('admin.publish')}</> : <><EyeOff size={13} /> {t('admin.hide')}</>}
                </button>
              </div>
              {review.comment && <p className="mt-2 text-sm leading-relaxed text-ink-soft">{review.comment}</p>}
              {review.sellerResponse && (
                <div className="mt-2 rounded-lg border-s-2 border-clay/40 bg-paper px-3 py-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-clay">{t('account.sellerResponse')}</p>
                  <p className="mt-0.5 text-xs text-ink-soft">{review.sellerResponse}</p>
                </div>
              )}
            </article>
          ))}
          <Pager page={pagination.page} totalPages={pagination.totalPages} onChange={setPage} />
        </div>
      )}
    </AdminLayout>
  );
}
