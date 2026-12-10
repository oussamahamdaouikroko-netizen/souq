import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { dictionaries, type TranslationKey } from './translations';
import { SUPPORTED_LOCALES, type Locale } from '../../../shared/constants';

type Vars = Record<string, string | number>;

interface I18nValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: TranslationKey, vars?: Vars) => string;
  dir: 'ltr' | 'rtl';
  isRtl: boolean;
  formatPrice: (amount: number) => string;
  formatDate: (value: string | null | undefined, opts?: Intl.DateTimeFormatOptions) => string;
  formatRelative: (value: string | null | undefined) => string;
  localizedName: (name: { en: string; fr: string; ar: string } | undefined | null) => string;
}

const I18nContext = createContext<I18nValue | null>(null);
const STORAGE_KEY = 'souq_locale';

function detectLocale(): Locale {
  const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
  if (stored === 'fr' || stored === 'ar' || stored === 'en') return stored;
  if (typeof navigator !== 'undefined') {
    const lang = navigator.language.slice(0, 2);
    if (SUPPORTED_LOCALES.includes(lang as Locale)) return lang as Locale;
  }
  return 'fr';
}

const intlLocale = (locale: Locale) => (locale === 'ar' ? 'ar-DZ' : locale === 'fr' ? 'fr-FR' : 'en-GB');

export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(' ', 'T')}Z` : value;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function I18nProvider({ children, initialLocale }: { children: ReactNode; initialLocale?: Locale }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale ?? detectLocale);
  const dir = locale === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    try {
      localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      /* private mode */
    }
  }, [locale, dir]);

  const setLocale = useCallback((next: Locale) => setLocaleState(next), []);

  const t = useCallback(
    (key: TranslationKey, vars?: Vars) => {
      const dict = dictionaries[locale] ?? dictionaries.fr;
      let text: string = dict[key] ?? dictionaries.fr[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      }
      return text;
    },
    [locale],
  );

  const formatPrice = useCallback(
    (amount: number) => {
      const value = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(amount);
      return `${value} ${locale === 'ar' ? 'دج' : 'DA'}`;
    },
    [locale],
  );

  const formatDate = useCallback(
    (value: string | null | undefined, opts?: Intl.DateTimeFormatOptions) => {
      const date = parseDate(value);
      if (!date) return '—';
      return new Intl.DateTimeFormat(intlLocale(locale), opts ?? { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
    },
    [locale],
  );

  const formatRelative = useCallback(
    (value: string | null | undefined) => {
      const date = parseDate(value);
      if (!date) return '—';
      const diff = Date.now() - date.getTime();
      const minutes = Math.floor(diff / 60_000);
      if (minutes < 1) return t('common.justNow');
      if (minutes < 60) return t('common.minutesAgo', { n: minutes });
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return t('common.hoursAgo', { n: hours });
      const days = Math.floor(hours / 24);
      if (days < 30) return t('common.daysAgo', { n: days });
      return formatDate(value);
    },
    [formatDate, t],
  );

  const localizedName = useCallback(
    (name: { en: string; fr: string; ar: string } | undefined | null) => {
      if (!name) return '';
      return name[locale] ?? name.fr ?? name.en;
    },
    [locale],
  );

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      setLocale,
      t,
      dir,
      isRtl: locale === 'ar',
      formatPrice,
      formatDate,
      formatRelative,
      localizedName,
    }),
    [locale, setLocale, t, dir, formatPrice, formatDate, formatRelative, localizedName],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}

export const localeLabels: Record<Locale, string> = { fr: 'Français', ar: 'العربية', en: 'English' };
