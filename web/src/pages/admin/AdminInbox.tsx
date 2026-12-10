import { useEffect, useState } from 'react';
import { Archive, Check, Inbox, Mail, MailOpen } from 'lucide-react';
import clsx from 'clsx';
import { api } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useToast } from '../../lib/toast';
import { AdminLayout } from '../../components/AdminLayout';
import { EmptyState, Modal, PageLoader, Tabs } from '../../components/ui';
import { usePageMeta } from '../../lib/seo';

interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'read' | 'archived';
  createdAt: string;
}

const TABS = [
  { key: '', label: 'admin.all' },
  { key: 'new', label: 'admin.msg.new' },
  { key: 'read', label: 'admin.msg.read' },
  { key: 'archived', label: 'admin.msg.archived' },
];

export default function AdminInboxPage() {
  const { t, formatRelative } = useI18n();
  const { notify } = useToast();
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<ContactMessage | null>(null);
  usePageMeta({ title: t('admin.messages') });

  const load = () => {
    setLoading(true);
    api
      .get<{ messages: ContactMessage[] }>('/admin/contact-messages')
      .then((data) => setMessages(data.messages))
      .catch(() => setMessages([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const setStatus = async (message: ContactMessage, status: string) => {
    try {
      await api.patch(`/admin/contact-messages/${message.id}`, { status });
      if (active?.id === message.id) setActive({ ...message, status: status as ContactMessage['status'] });
      load();
    } catch (error) {
      notify(error instanceof Error ? error.message : t('common.error'), 'error');
    }
  };

  const visible = messages.filter((message) => !filter || message.status === filter);
  const counts = {
    new: messages.filter((message) => message.status === 'new').length,
    read: messages.filter((message) => message.status === 'read').length,
    archived: messages.filter((message) => message.status === 'archived').length,
  };

  return (
    <AdminLayout title={t('admin.messages')} subtitle={t('admin.messagesSub')}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          tabs={TABS.map((tab) => ({
            key: tab.key,
            label: `${t(tab.label as 'admin.all')}${tab.key ? ` (${counts[tab.key as keyof typeof counts]})` : ` (${messages.length})`}`,
          }))}
          active={filter}
          onChange={setFilter}
        />
      </div>

      {loading ? (
        <PageLoader />
      ) : visible.length === 0 ? (
        <EmptyState icon={<Inbox size={22} />} title={t('admin.noMessages')} />
      ) : (
        <div className="space-y-2">
          {visible.map((message) => (
            <article
              key={message.id}
              className={clsx('card cursor-pointer p-4 transition hover:border-clay/40', message.status === 'new' && 'border-clay/25 bg-clay/[0.03]')}
              onClick={() => {
                setActive(message);
                if (message.status === 'new') setStatus(message, 'read');
              }}
            >
              <div className="flex items-start gap-3">
                <span className={clsx('mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full', message.status === 'new' ? 'bg-clay text-cream' : 'bg-sand text-muted')}>
                  {message.status === 'archived' ? <Archive size={14} /> : message.status === 'new' ? <Mail size={14} /> : <MailOpen size={14} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-ink">
                      {message.subject}
                      {message.status === 'new' && <span className="badge badge-clay ms-2">{t('admin.msg.new')}</span>}
                    </p>
                    <p className="text-[10px] text-muted">{formatRelative(message.createdAt)}</p>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {message.name} · {message.email}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs text-ink-soft">{message.message}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(active)}
        onClose={() => setActive(null)}
        title={active?.subject ?? t('admin.messages')}
        footer={
          active && (
            <>
              <button type="button" onClick={() => setStatus(active, 'read')} className="btn btn-outline btn-sm">
                <Check size={13} /> {t('admin.markRead')}
              </button>
              <button type="button" onClick={() => setStatus(active, 'archived')} className="btn btn-primary btn-sm">
                <Archive size={13} /> {t('admin.archive')}
              </button>
            </>
          )
        }
      >
        {active && (
          <div className="space-y-3">
            <div className="rounded-xl border border-line bg-paper p-3 text-xs">
              <p className="font-semibold text-ink">{active.name}</p>
              <a href={`mailto:${active.email}`} className="text-clay hover:underline">{active.email}</a>
              <p className="mt-1 text-[10px] text-muted">{formatRelative(active.createdAt)}</p>
            </div>
            <p className="whitespace-pre-line text-sm leading-relaxed text-ink-soft">{active.message}</p>
            <a href={`mailto:${active.email}?subject=Re: ${encodeURIComponent(active.subject)}`} className="btn btn-primary btn-block">
              <Mail size={14} /> {t('admin.replyByEmail')}
            </a>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
