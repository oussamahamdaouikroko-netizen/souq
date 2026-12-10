import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import clsx from 'clsx';
import { api, type Pagination } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useToast } from '../../lib/toast';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert, EmptyState, Modal, PageLoader, Pagination as Pager, Tabs } from '../../components/ui';
import { REPORT_REASON_LABELS } from '../../../../shared/constants';
import { usePageMeta } from '../../lib/seo';

interface Report {
  id: string;
  reason: string;
  details: string | null;
  status: string;
  resolutionNote: string | null;
  createdAt: string;
  product: { id: string; title: string | null; slug: string | null; status: string | null };
  reporter: string | null;
}

export default function AdminReportsPage() {
  const { t, formatDate } = useI18n();
  const { notify } = useToast();
  const [reports, setReports] = useState<Report[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [status, setStatus] = useState('open');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<{ report: Report; status: string } | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  usePageMeta({ title: t('admin.reports') });

  const load = () => {
    setLoading(true);
    api
      .get<{ reports: Report[]; pagination: Pagination }>('/admin/reports', { status: status || undefined, page, limit: 20 })
      .then((data) => {
        setReports(data.reports);
        setPagination(data.pagination);
      })
      .catch(() => setReports([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, [status, page]);

  const resolve = async () => {
    if (!active) return;
    setBusy(true);
    setError(null);
    try {
      await api.patch(`/admin/reports/${active.report.id}`, { status: active.status, resolutionNote: note || undefined });
      notify(t('common.saved'));
      setActive(null);
      setNote('');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminLayout title={t('admin.reports')} subtitle={t('admin.reportsSub')}>
      <div className="mb-4">
        <Tabs
          tabs={[
            { key: 'open', label: t('admin.report.open') },
            { key: 'reviewing', label: t('admin.report.reviewing') },
            { key: 'resolved', label: t('admin.report.resolved') },
            { key: 'dismissed', label: t('admin.report.dismissed') },
            { key: '', label: t('admin.all') },
          ]}
          active={status}
          onChange={(next) => {
            setStatus(next);
            setPage(1);
          }}
        />
      </div>

      {loading ? (
        <PageLoader />
      ) : reports.length === 0 ? (
        <EmptyState
          icon={<ShieldAlert size={22} />}
          title={status === 'open' ? t('admin.noReports') : t('admin.noReportsFiltered')}
          description={t('admin.reportsSub')}
        />
      ) : (
        <div className="space-y-3">
          {reports.map((report) => (
            <article key={report.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={clsx('badge', report.status === 'open' ? 'badge-clay' : report.status === 'reviewing' ? 'badge-gold' : report.status === 'resolved' ? 'badge-olive' : 'badge-sand')}>
                      {t(`admin.report.${report.status}` as 'admin.report.open')}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                      {REPORT_REASON_LABELS[report.reason]?.fr ?? report.reason}
                    </span>
                  </div>
                  {report.product.slug ? (
                    <Link to={`/product/${report.product.slug}`} className="mt-1 block text-sm font-semibold text-ink hover:text-clay">
                      {report.product.title}
                    </Link>
                  ) : (
                    <p className="mt-1 text-sm font-semibold text-ink">{report.product.title ?? '—'}</p>
                  )}
                  <p className="text-[11px] text-muted">
                    {t('admin.reportedBy')} {report.reporter ?? '—'} · {formatDate(report.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {report.status === 'open' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.patch(`/admin/reports/${report.id}`, { status: 'reviewing' });
                        notify(t('common.saved'));
                        load();
                      }}
                      className="btn btn-outline btn-sm"
                    >
                      <ShieldAlert size={13} /> {t('admin.startReview')}
                    </button>
                  )}
                  {(report.status === 'open' || report.status === 'reviewing') && (
                    <>
                      <button type="button" onClick={() => { setActive({ report, status: 'resolved' }); setNote(''); setError(null); }} className="btn btn-primary btn-sm">
                        <CheckCircle2 size={13} /> {t('admin.resolve')}
                      </button>
                      <button type="button" onClick={() => { setActive({ report, status: 'dismissed' }); setNote(''); setError(null); }} className="btn btn-cream btn-sm !text-clay">
                        <XCircle size={13} /> {t('admin.dismiss')}
                      </button>
                    </>
                  )}
                </div>
              </div>
              {report.details && <p className="mt-2 rounded-lg bg-paper px-3 py-2 text-xs leading-relaxed text-ink-soft">{report.details}</p>}
              {report.resolutionNote && (
                <p className="mt-2 text-[11px] text-muted">
                  <span className="font-semibold text-ink-soft">{t('admin.resolution')} :</span> {report.resolutionNote}
                </p>
              )}
            </article>
          ))}
          <Pager page={pagination.page} totalPages={pagination.totalPages} onChange={setPage} />
        </div>
      )}

      <Modal
        open={Boolean(active)}
        onClose={() => setActive(null)}
        title={active?.status === 'dismissed' ? t('admin.dismiss') : t('admin.resolve')}
        footer={
          <>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setActive(null)}>{t('common.cancel')}</button>
            <button type="button" onClick={resolve} disabled={busy} className="btn btn-primary btn-sm">{busy ? t('common.saving') : t('common.confirm')}</button>
          </>
        }
      >
        {error && <Alert tone="danger">{error}</Alert>}
        <p className="mt-2 text-sm text-ink-soft">{active?.report.product.title}</p>
        <div className="mt-3">
          <label className="label" htmlFor="resolution-note">{t('admin.resolution')}</label>
          <textarea id="resolution-note" rows={3} maxLength={1000} className="input resize-none" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('admin.resolutionPlaceholder')} />
        </div>
      </Modal>
    </AdminLayout>
  );
}
