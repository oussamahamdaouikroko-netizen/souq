import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import { PageLoader, EmptyState } from './ui';
import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

export function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  return <Outlet />;
}

export function RequireSeller() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const { t } = useI18n();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (!user.isSeller && user.role !== 'admin') {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={<ShieldAlert size={22} />}
          title={t('seller.dashboard')}
          description={t('auth.sellerOptIn')}
          action={
            <Link to="/seller/listings/new" className="btn btn-primary">
              {t('seller.newListing')}
            </Link>
          }
        />
      </div>
    );
  }
  return <Outlet />;
}

export function RequireAdmin() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const { t } = useI18n();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (user.role !== 'admin') {
    return (
      <div className="container-page py-16">
        <EmptyState icon={<ShieldAlert size={22} />} title={t('forbidden.title')} description={t('forbidden.body')} action={<Link to="/" className="btn btn-outline">{t('notFound.cta')}</Link>} />
      </div>
    );
  }
  return <Outlet />;
}
