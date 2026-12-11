import { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useToast } from '../../lib/toast';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert, PageLoader } from '../../components/ui';
import { usePageMeta } from '../../lib/seo';

const DEFAULTS: Record<string, string> = {
  site_name: 'SOUQ.COM',
  support_email: 'support@souq.dz',
  support_phone: '+213 21 00 00 00',
  currency: 'DZD',
  listing_days: '60',
  announcement: '',
};

export default function AdminSettingsPage() {
  const { t } = useI18n();
  const { notify } = useToast();
  const [values, setValues] = useState<Record<string, string>>({});
  const [original, setOriginal] = useState<Record<string, string>>({});
  const [newKey, setNewKey] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  usePageMeta({ title: t('admin.settings') });

  useEffect(() => {
    api
      .get<{ settings: Record<string, unknown> }>('/admin/settings')
      .then((data) => {
        const flat: Record<string, string> = {};
        for (const [key, value] of Object.entries(data.settings)) {
          flat[key] = typeof value === 'string' ? value : JSON.stringify(value);
        }
        setValues(flat);
        setOriginal(flat);
      })
      .catch((err) => setError(err instanceof Error ? err.message : t('common.error')))
      .finally(() => setLoading(false));
  }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.put('/admin/settings', values);
      setOriginal(values);
      notify(t('common.saved'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  const addKey = () => {
    const key = newKey.trim();
    if (!/^[a-z0-9_]{2,60}$/.test(key)) {
      setError(t('admin.invalidKey'));
      return;
    }
    setValues((prev) => ({ ...prev, [key]: '' }));
    setNewKey('');
  };

  const dirty = JSON.stringify(values) !== JSON.stringify(original);

  return (
    <AdminLayout
      title={t('admin.settings')}
      subtitle={t('admin.settingsSub')}
      action={
        <button type="submit" form="settings-form" disabled={saving || !dirty} className="btn btn-primary btn-sm">
          <Save size={14} /> {saving ? t('common.saving') : t('common.save')}
        </button>
      }
    >
      {loading ? (
        <PageLoader />
      ) : (
        <form id="settings-form" onSubmit={save} className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          <div className="card p-5">
            <div className="space-y-4">
              {Object.entries(values).map(([key, value]) => (
                <div key={key}>
                  <div className="flex items-center justify-between">
                    <label className="label !mb-1" htmlFor={`setting-${key}`}>
                      {key}
                      {key in DEFAULTS && <span className="ms-1.5 text-[9px] font-normal text-muted/70">default</span>}
                    </label>
                    {!(key in DEFAULTS) && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = { ...values };
                          delete next[key];
                          setValues(next);
                        }}
                        className="rounded p-1 text-muted hover:text-clay"
                        aria-label={t('common.delete')}
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                  <textarea
                    id={`setting-${key}`}
                    rows={value.length > 90 ? 3 : 1}
                    maxLength={2000}
                    className="input resize-none text-xs"
                    value={value}
                    onChange={(e) => setValues({ ...values, [key]: e.target.value })}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="card flex flex-wrap items-end gap-2 p-4">
            <div className="min-w-48 flex-1">
              <label className="label" htmlFor="new-setting">{t('admin.newSetting')}</label>
              <input id="new-setting" className="input text-xs" value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="maintenance_banner" />
            </div>
            <button type="button" onClick={addKey} className="btn btn-outline btn-sm">
              <Plus size={13} /> {t('common.add')}
            </button>
          </div>
          <p className="text-[11px] text-muted">{t('admin.settingsHint')}</p>
        </form>
      )}
    </AdminLayout>
  );
}
