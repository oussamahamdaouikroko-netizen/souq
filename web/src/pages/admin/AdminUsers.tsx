import { useEffect, useState } from 'react';
import { CheckCircle2, Search, ShieldCheck, ShieldOff, Store, UserX } from 'lucide-react';
import clsx from 'clsx';
import { api, type Pagination } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useI18n } from '../../lib/i18n';
import { useToast } from '../../lib/toast';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert, EmptyState, Modal, Pagination as Pager, PageLoader } from '../../components/ui';
import { usePageMeta } from '../../lib/seo';

interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin';
  status: 'active' | 'suspended';
  isSeller: boolean;
  phone: string | null;
  city: string | null;
  wilaya: string | null;
  listings: number;
  purchases: number;
  createdAt: string;
  lastLoginAt: string | null;
}

export default function AdminUsersPage() {
  const { t, formatDate } = useI18n();
  const { user: me } = useAuth();
  const { notify } = useToast();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState<{ user: AdminUser; patch: { role?: 'user' | 'admin'; status?: 'active' | 'suspended'; isSeller?: boolean } } | null>(null);
  const [error, setError] = useState<string | null>(null);
  usePageMeta({ title: t('admin.users') });

  const load = () => {
    setLoading(true);
    api
      .get<{ users: AdminUser[]; pagination: Pagination }>('/admin/users', { page, limit: 20, q: search || undefined, role: role || undefined, status: status || undefined })
      .then((data) => {
        setUsers(data.users);
        setPagination(data.pagination);
      })
      .catch(() => setUsers([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, [page, search, role, status]);

  const apply = async () => {
    if (!target) return;
    setError(null);
    try {
      await api.patch(`/admin/users/${target.user.id}`, target.patch);
      notify(t('common.saved'));
      setTarget(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  return (
    <AdminLayout title={t('admin.users')} subtitle={t('admin.usersSub')}>
      <div className="card mb-4 flex flex-wrap items-end gap-2 p-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(q);
          }}
          className="flex flex-1 gap-2"
        >
          <div className="relative min-w-0 flex-1">
            <Search size={14} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('admin.searchUsers')} className="input !py-2 ps-8 text-xs" />
          </div>
          <button type="submit" className="btn btn-outline btn-sm">{t('common.search')}</button>
        </form>
        <select className="input !w-auto !py-2 text-xs" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
          <option value="">{t('admin.allRoles')}</option>
          <option value="user">{t('admin.roleUser')}</option>
          <option value="admin">{t('admin.roleAdmin')}</option>
        </select>
        <select className="input !w-auto !py-2 text-xs" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">{t('admin.allStatuses')}</option>
          <option value="active">{t('admin.status.active')}</option>
          <option value="suspended">{t('admin.status.suspended')}</option>
        </select>
      </div>

      {loading ? (
        <PageLoader />
      ) : users.length === 0 ? (
        <EmptyState title={t('admin.noUsers')} />
      ) : (
        <div className="card overflow-hidden">
          <div className="table-wrap">
            <table className="table-souq">
              <thead>
                <tr>
                  <th>{t('admin.user')}</th>
                  <th>{t('admin.role')}</th>
                  <th className="hidden sm:table-cell">{t('admin.activity')}</th>
                  <th>{t('admin.status')}</th>
                  <th className="hidden md:table-cell">{t('admin.joined')}</th>
                  <th className="text-end">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <p className="text-xs font-semibold text-ink">{u.name}</p>
                      <p className="text-[10px] text-muted">{u.email}</p>
                      {(u.city || u.wilaya) && <p className="text-[10px] text-muted/80">{[u.city, u.wilaya].filter(Boolean).join(', ')}</p>}
                    </td>
                    <td>
                      <span className={clsx('badge', u.role === 'admin' ? 'badge-ink' : 'badge-sand')}>{u.role === 'admin' ? 'Admin' : t('admin.roleUser')}</span>
                      {u.isSeller && <span className="badge badge-olive ms-1">{t('admin.seller')}</span>}
                    </td>
                    <td className="hidden sm:table-cell">
                      <p className="text-[11px] text-ink-soft">{u.listings} {t('seller.listings').toLowerCase()}</p>
                      <p className="text-[10px] text-muted">{u.purchases} {t('nav.purchases').toLowerCase()}</p>
                    </td>
                    <td>
                      <span className={clsx('badge', u.status === 'active' ? 'badge-olive' : 'badge-clay')}>{t(`admin.status.${u.status}` as 'admin.status.active')}</span>
                    </td>
                    <td className="hidden text-[11px] text-muted md:table-cell">{formatDate(u.createdAt)}</td>
                    <td>
                      <div className="flex flex-wrap justify-end gap-1">
                        {u.id !== me?.id && (
                          <>
                            {u.role === 'user' ? (
                              <button type="button" onClick={() => setTarget({ user: u, patch: { role: 'admin' } })} className="btn btn-cream btn-sm" title={t('admin.promote')}>
                                <ShieldCheck size={13} />
                              </button>
                            ) : (
                              <button type="button" onClick={() => setTarget({ user: u, patch: { role: 'user' } })} className="btn btn-cream btn-sm" title={t('admin.demote')}>
                                <ShieldOff size={13} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setTarget({ user: u, patch: { status: u.status === 'active' ? 'suspended' : 'active' } })}
                              className={clsx('btn btn-sm', u.status === 'active' ? 'btn-cream !text-clay' : 'btn-cream !text-olive')}
                              title={u.status === 'active' ? t('admin.suspend') : t('admin.activate')}
                            >
                              {u.status === 'active' ? <UserX size={13} /> : <CheckCircle2 size={13} />}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setTarget({ user: u, patch: { isSeller: !u.isSeller } })}
                          className={clsx('btn btn-sm', u.isSeller ? 'btn-cream !text-clay' : 'btn-cream !text-olive')}
                          title={u.isSeller ? t('admin.removeSeller') : t('admin.grantSeller')}
                        >
                          <Store size={13} />
                        </button>
                      </div>
                    </td>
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

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={t('common.confirm')}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setTarget(null)}>{t('common.cancel')}</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={apply}>{t('common.confirm')}</button>
          </>
        }
      >
        {error && <Alert tone="danger">{error}</Alert>}
        <p className="mt-2 text-sm text-ink-soft">
          {target?.user.name} · {target?.user.email}
        </p>
        <p className="mt-1 text-xs text-muted">
          {Object.entries(target?.patch ?? {})
            .map(([key, value]) => `${key}: ${String(value)}`)
            .join(' · ')}
        </p>
      </Modal>
    </AdminLayout>
  );
}
