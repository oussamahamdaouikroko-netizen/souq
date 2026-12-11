import { useState } from 'react';
import { Info, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { STATIC_PREVIEW } from '../lib/asset';

const STORAGE_KEY = 'souq_static_preview_dismissed';

const COPY = {
  fr: {
    title: 'Aperçu statique sur GitHub Pages',
    body: 'Catalogue de démonstration en lecture seule. Les comptes, la messagerie, les commandes et la publication d’annonces nécessitent l’API SOUQ, qui n’est pas déployée ici.',
    link: 'Voir le guide de déploiement',
  },
  ar: {
    title: 'معاينة ثابتة على GitHub Pages',
    body: 'كتالوج تجريبي للقراءة فقط. الحسابات والرسائل والطلبات ونشر الإعلانات تتطلب واجهة SOUQ البرمجية، وهي غير منشورة هنا.',
    link: 'دليل النشر',
  },
  en: {
    title: 'Static preview on GitHub Pages',
    body: 'Read-only demo catalogue. Accounts, messaging, orders and listing creation require the SOUQ API, which is not deployed here.',
    link: 'Deployment guide',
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
        <button type="button" onClick={dismiss} aria-label="Fermer" className="rounded p-1 hover:bg-cream/10">
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
