import { useState } from 'react';
import { Info, RotateCcw, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { STATIC_PREVIEW } from '../lib/asset';
import { resetLocalDatabase } from '../lib/local/db';
import { clearSession } from '../lib/local/auth';

const STORAGE_KEY = 'souq_local_demo_dismissed';

const COPY = {
  fr: {
    title: 'Démo locale dans votre navigateur',
    body: 'Comptes, annonces, favoris, messages et commandes sont enregistrés dans IndexedDB sur cet appareil. Aucune donnée n’est envoyée à un serveur : l’authentification est une démo, sans e-mail ni paiement réel.',
    link: 'Guide de déploiement',
    reset: 'Réinitialiser les données',
    close: 'Fermer la bannière',
    confirm: 'Effacer toutes les données locales (comptes, annonces, commandes) et recharger la démo ?',
  },
  ar: {
    title: 'نسخة تجريبية محلية في متصفحك',
    body: 'تُحفظ الحسابات والإعلانات والمفضلة والرسائل والطلبات في IndexedDB على هذا الجهاز. لا تُرسل أي بيانات إلى خادم: المصادقة تجريبية، دون بريد أو دفع حقيقي.',
    link: 'دليل النشر',
    reset: 'إعادة تعيين البيانات',
    close: 'إغلاق الشريط',
    confirm: 'حذف جميع البيانات المحلية (الحسابات، الإعلانات، الطلبات) وإعادة تحميل النسخة التجريبية؟',
  },
  en: {
    title: 'Local demo in your browser',
    body: 'Accounts, listings, favourites, messages and orders are stored in IndexedDB on this device. Nothing is sent to a server: authentication is a demo, with no email delivery or real payment.',
    link: 'Deployment guide',
    reset: 'Reset local data',
    close: 'Close banner',
    confirm: 'Erase all local data (accounts, listings, orders) and reload the demo?',
  },
} as const;

export function StaticPreviewBanner() {
  const { locale } = useI18n();
  const [visible, setVisible] = useState(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEY) !== '1';
    } catch {
      return true;
    }
  });

  if (!STATIC_PREVIEW || !visible) return null;
  const copy = COPY[locale] ?? COPY.fr;

  const dismiss = () => {
    setVisible(false);
    try {
      sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {
      /* private mode */
    }
  };

  const reset = async () => {
    if (!window.confirm(copy.confirm)) return;
    await resetLocalDatabase();
    clearSession();
    window.location.reload();
  };

  return (
    <div className="bg-ink text-cream">
      <div className="container-page flex items-start gap-3 py-2.5 text-xs leading-relaxed sm:items-center">
        <Info size={15} className="mt-0.5 shrink-0 text-clay sm:mt-0" aria-hidden="true" />
        <p className="flex-1">
          <strong className="font-semibold">{copy.title}.</strong> {copy.body}{' '}
          <a
            className="underline decoration-clay/70 underline-offset-2 hover:text-clay"
            href="https://github.com/oussamahamdaouikroko-netizen/souq/blob/main/docs/DEPLOYMENT.md"
            target="_blank"
            rel="noreferrer"
          >
            {copy.link}
          </a>
        </p>
        <button
          type="button"
          onClick={reset}
          className="flex shrink-0 items-center gap-1 rounded border border-cream/20 px-2 py-1 text-[10px] font-semibold hover:bg-cream/10"
        >
          <RotateCcw size={11} /> <span className="hidden sm:inline">{copy.reset}</span>
        </button>
        <button type="button" onClick={dismiss} aria-label={copy.close} className="rounded p-1 hover:bg-cream/10">
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
