import { useEffect, useState } from 'react';
import { ScrollText } from 'lucide-react';
import { api, type Pagination } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { AdminLayout } from '../../components/AdminLayout';
import { EmptyState, PageLoader, Pagination as Pager } from '../../components/ui';
import { usePageMeta } from '../../lib/seo';

interface LogRow {
  id: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  meta: string | null;
  ip: string | null;
  admin: string | null;
  createdAt: string;
}

export default function AdminLogsPage() {
  const { t, formatDate } = useI18n();
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 30, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  usePageMeta({ title: t('admin.logs') });

  useEffect(() => {
    setLoading(true);
    api
      .get<{ logs: LogRow[]; pagination: Pagination }>('/admin/logs', { page, limit: 30 })
      .then((data) => {
        setLogs(data.logs);
        setPagination(data.pagination);
      })
      .catch(() => setLogs([]))
      .finally(() => setLoading(false));
  }, [page]);

  return (
    <AdminLayout title={t('admin.logs')} subtitle={t('admin.logsSub')}>
      {loading ? (
        <PageLoader />
      ) : logs.length === 0 ? (
        <EmptyState icon={<ScrollText size={22} />} title={t('admin.noLogs')} />
      ) : (
        <div className="card overflow-hidden">
          <div className="table-wrap">
            <table className="table-souq">
              <thead>
                <tr>
                  <th>{t('admin.action')}</th>
                  <th>{t('admin.entity')}</th>
                  <th className="hidden md:table-cell">{t('admin.meta')}</th>
                  <th className="hidden sm:table-cell">{t('admin.admin')}</th>
                  <th>{t('admin.date')}</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap font-mono text-[11px] font-semibold text-ink">{log.action}</td>
                    <td className="text-[11px] text-ink-soft">
                      {log.entityType ?? '—'}
                      {log.entityId && <span className="block text-[9px] text-muted">{log.entityId}</span>}
                    </td>
                    <td className="hidden max-w-64 md:table-cell">
                      <code className="block truncate text-[10px] text-muted">{log.meta ?? '—'}</code>
                    </td>
                    <td className="hidden text-[10px] text-muted sm:table-cell">
                      {log.admin ?? 'system'}
                      {log.ip && <span className="block text-[9px]">{log.ip}</span>}
                    </td>
                    <td className="whitespace-nowrap text-[10px] text-muted">{formatDate(log.createdAt, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-line p-3">
            <Pager page={pagination.page} totalPages={pagination.totalPages} onChange={setPage} />
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
