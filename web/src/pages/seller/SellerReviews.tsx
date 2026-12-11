import { useEffect, useState } from 'react';
import { MessageSquareReply, Star } from 'lucide-react';
import { api } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useToast } from '../../lib/toast';
import { AccountLayout } from '../../components/AccountLayout';
import { Alert, EmptyState, Modal, PageLoader, Stars } from '../../components/ui';
import { usePageMeta } from '../../lib/seo';

interface SellerReview {
  id: string;
  rating: number;
  comment: string | null;
  sellerResponse: string | null;
  status: string;
  createdAt: string;
  buyerName: string;
  product: { title: string | null; slug: string | null };
}

export default function SellerReviewsPage() {
  const { t, formatDate } = useI18n();
  const { notify } = useToast();
  const [reviews, setReviews] = useState<SellerReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<SellerReview | null>(null);
  const [response, setResponse] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  usePageMeta({ title: t('seller.reviewsTitle') });

  const load = () => {
    setLoading(true);
    api
      .get<{ reviews: SellerReview[] }>('/seller/reviews')
      .then((data) => setReviews(data.reviews))
      .catch(() => setReviews([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const respond = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!active) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`/reviews/${active.id}/respond`, { response });
      notify(t('common.saved'));
      setActive(null);
      setResponse('');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const average = reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : 0;

  return (
    <AccountLayout area="seller" title={t('seller.reviewsTitle')} subtitle={t('seller.reviewsSub')}>
      {loading ? (
        <PageLoader />
      ) : reviews.length === 0 ? (
        <EmptyState icon={<Star size={22} />} title={t('seller.reviewsEmpty')} description={t('seller.reviewsSub')} />
      ) : (
        <div className="space-y-4">
          <div className="card flex flex-wrap items-center gap-4 p-4">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-3xl font-semibold text-ink">{average.toFixed(1)}</span>
              <Stars value={average} showValue={false} />
            </div>
            <p className="text-xs text-muted">{reviews.length} {t('store.reviews').toLowerCase()}</p>
          </div>
          {reviews.map((review) => (
            <article key={review.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink">{review.buyerName}</p>
                  <p className="text-[11px] text-muted">
                    {review.product.title} · {formatDate(review.createdAt)}
                  </p>
                </div>
                <Stars value={review.rating} showValue={false} />
              </div>
              {review.comment && <p className="mt-2 text-sm leading-relaxed text-ink-soft">{review.comment}</p>}
              {review.sellerResponse ? (
                <div className="mt-3 rounded-lg border-s-2 border-clay/40 bg-paper px-3 py-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-clay">{t('account.sellerResponse')}</p>
                  <p className="mt-1 text-xs text-ink-soft">{review.sellerResponse}</p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setActive(review);
                    setResponse('');
                    setError(null);
                  }}
                  className="btn btn-outline btn-sm mt-3"
                >
                  <MessageSquareReply size={13} /> {t('seller.respond')}
                </button>
              )}
            </article>
          ))}
        </div>
      )}

      <Modal open={Boolean(active)} onClose={() => setActive(null)} title={t('seller.respond')}>
        <form onSubmit={respond} className="space-y-3">
          {error && <Alert tone="danger">{error}</Alert>}
          <Alert tone="info">{t('seller.responseHint')}</Alert>
          <textarea rows={4} required minLength={2} maxLength={600} className="input resize-none" value={response} onChange={(e) => setResponse(e.target.value)} placeholder={t('seller.responsePlaceholder')} />
          <button type="submit" disabled={busy} className="btn btn-primary btn-block">
            {busy ? t('common.sending') : t('common.send')}
          </button>
        </form>
      </Modal>
    </AccountLayout>
  );
}
