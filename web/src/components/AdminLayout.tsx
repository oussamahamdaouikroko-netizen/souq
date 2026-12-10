import { type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  FolderTree,
  LayoutDashboard,
  Mail,
  Package,
  ScrollText,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Star,
  Users,
} from 'lucide-react';
import clsx from 'clsx';
import { useI18n } from '../lib/i18n';

const links = [
  { to: '/admin', label: 'navAdmin.dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'navAdmin.users', icon: Users },
  { to: '/admin/listings', label: 'navAdmin.listings', icon: Package },
  { to: '/admin/categories', label: 'navAdmin.categories', icon: FolderTree },
  { to: '/admin/orders', label: 'navAdmin.orders', icon: ShoppingBag },
  { to: '/admin/reviews', label: 'navAdmin.reviews', icon: Star },
  { to: '/admin/reports', label: 'navAdmin.reports', icon: ShieldAlert },
  { to: '/admin/messages', label: 'navAdmin.messages', icon: Mail },
  { to: '/admin/settings', label: 'navAdmin.settings', icon: Settings },
  { to: '/admin/logs', label: 'navAdmin.logs', icon: ScrollText },
];

export function AdminLayout({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useI18n();

  return (
    <div className="container-page py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow flex items-center gap-1.5">
            <BarChart3 size={12} /> SOUQ Admin
          </p>
          <h1 className="h-display mt-1 text-2xl text-ink sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>

      <div className="grid gap-6 lg:grid-cols-[13rem_1fr]">
        <nav aria-label="Admin" className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:overflow-visible lg:px-0">
          <ul className="flex gap-1.5 pb-2 lg:sticky lg:top-32 lg:flex-col lg:gap-0.5 lg:pb-0">
            {links.map((link) => (
              <li key={link.to} className="shrink-0">
                <NavLink
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition',
                      isActive ? 'bg-ink text-cream' : 'text-ink-soft hover:bg-sand',
                    )
                  }
                >
                  <link.icon size={15} />
                  {t(link.label as 'navAdmin.dashboard')}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
