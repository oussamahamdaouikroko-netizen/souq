import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Facebook, Instagram, Mail, MapPin, Send } from 'lucide-react';
import { Logo } from './Logo';
import { useI18n } from '../lib/i18n';
import { useCatalog } from '../lib/catalog';
import { api } from '../lib/api';
import { useToast } from '../lib/toast';
import { STATIC_PREVIEW } from '../lib/asset';

export function Footer() {
  const { t, localizedName } = useI18n();
  const { categories, settings } = useCatalog();
  const { notify } = useToast();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const subscribe = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.includes('@')) return;
    setBusy(true);
    try {
      await api.post('/newsletter', { email, source: 'footer' });
      notify(t(STATIC_PREVIEW ? 'footer.subscribedLocal' : 'footer.subscribed'));
      setEmail('');
    } catch (error) {
      notify(error instanceof Error ? error.message : t('common.error'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <footer className="mt-20 border-t border-line bg-night text-cream/70">
      <div className="container-page py-14">
        <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr_1fr_1fr]">
          <div>
            <div className="[&_span]:text-cream">
              <Logo />
            </div>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-cream/60">{t('footer.aboutText')}</p>
            <div className="mt-5 flex gap-2">
              <a href="https://facebook.com" target="_blank" rel="noreferrer noopener" aria-label="Facebook" className="grid h-9 w-9 place-items-center rounded-full border border-cream/15 text-cream/70 transition hover:border-gold hover:text-gold">
                <Facebook size={15} />
              </a>
              <a href="https://instagram.com" target="_blank" rel="noreferrer noopener" aria-label="Instagram" className="grid h-9 w-9 place-items-center rounded-full border border-cream/15 text-cream/70 transition hover:border-gold hover:text-gold">
                <Instagram size={15} />
              </a>
              <a href={`mailto:${settings.support_email ?? 'support@souq.dz'}`} aria-label="Email" className="grid h-9 w-9 place-items-center rounded-full border border-cream/15 text-cream/70 transition hover:border-gold hover:text-gold">
                <Mail size={15} />
              </a>
            </div>
            <p className="mt-5 flex items-start gap-2 text-xs text-cream/50">
              <MapPin size={14} className="mt-0.5 shrink-0" />
              <span>Alger, Algérie · {t('footer.copyright', { year: new Date().getFullYear() })}</span>
            </p>
          </div>

          <div>
            <h3 className="mb-3 font-display text-base text-cream">{t('footer.marketplace')}</h3>
            <ul className="space-y-2 text-sm">
              <FooterLink to="/products">{t('nav.products')}</FooterLink>
              <FooterLink to="/categories">{t('nav.categories')}</FooterLink>
              <FooterLink to="/stores">{t('nav.sellers')}</FooterLink>
              <FooterLink to="/seller/listings/new">{t('nav.addListing')}</FooterLink>
              {categories.slice(0, 3).map((cat) => (
                <FooterLink key={cat.id} to={`/category/${cat.slug}`}>
                  {localizedName(cat.name)}
                </FooterLink>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-3 font-display text-base text-cream">{t('footer.support')}</h3>
            <ul className="space-y-2 text-sm">
              <FooterLink to="/faq">{t('footer.faq')}</FooterLink>
              <FooterLink to="/safety">{t('footer.safety')}</FooterLink>
              <FooterLink to="/contact">{t('footer.contact')}</FooterLink>
              <FooterLink to="/about">{t('nav.about')}</FooterLink>
              <FooterLink to="/account">{t('nav.dashboard')}</FooterLink>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 font-display text-base text-cream">{t('footer.newsletter')}</h3>
            <p className="text-sm leading-relaxed text-cream/60">{t('footer.newsletterText')}</p>
            <form onSubmit={subscribe} className="mt-3 flex gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('footer.emailPlaceholder')}
                aria-label={t('footer.emailPlaceholder')}
                className="min-w-0 flex-1 rounded-full border border-cream/15 bg-cream/5 px-3.5 py-2 text-xs text-cream placeholder:text-cream/40 focus:border-gold focus:outline-none"
              />
              <button type="submit" disabled={busy} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-clay text-cream transition hover:bg-clay-dark disabled:opacity-60" aria-label={t('footer.subscribe')}>
                <Send size={15} className="rtl:-scale-x-100" />
              </button>
            </form>
            <div className="mt-5">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-cream/40">{t('footer.payments')}</p>
              <div className="flex flex-wrap gap-1.5">
                {['COD', 'BaridiMob', 'CIB', 'Virement'].map((method) => (
                  <span key={method} className="rounded-md border border-cream/15 px-2 py-1 text-[10px] font-semibold text-cream/60">
                    {method}
                  </span>
                ))}
              </div>
            </div>
            <ul className="mt-5 space-y-1.5 text-xs text-cream/50">
              <FooterLink to="/privacy">{t('footer.privacy')}</FooterLink>
              <FooterLink to="/terms">{t('footer.terms')}</FooterLink>
            </ul>
          </div>
        </div>
      </div>
      <div className="border-t border-cream/10 py-4">
        <div className="container-page flex flex-wrap items-center justify-between gap-3 text-[11px] text-cream/40">
          <p>{t('footer.copyright', { year: new Date().getFullYear() })}</p>
          {STATIC_PREVIEW && <p className="w-full text-[10px] leading-relaxed text-cream/35">{t('footer.localNote')}</p>}
          <p className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-olive" />
            {settings.support_email ? String(settings.support_email) : 'support@souq.dz'} · {settings.support_phone ? String(settings.support_phone) : '+213 21 00 00 00'}
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <li>
      <Link to={to} className="transition hover:text-gold">
        {children}
      </Link>
    </li>
  );
}
