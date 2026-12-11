import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BadgeCheck, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck, Sparkles, User } from 'lucide-react';
import { Logo } from '../components/Logo';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import { asset, STATIC_PREVIEW } from '../lib/asset';
import { useToast } from '../lib/toast';
import { api } from '../lib/api';
import { Alert, FieldError } from '../components/ui';
import { usePageMeta } from '../lib/seo';

function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="container-page py-8 md:py-12">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-line bg-cream shadow-soft lg:grid-cols-[0.95fr_1.05fr]">
        <div className="relative hidden overflow-hidden bg-ink lg:block">
          <img src={asset('/media/products/p63.webp')} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-ink/10" />
          <div className="relative flex h-full flex-col justify-between p-8 text-cream">
            <div className="[&_span]:text-cream">
              <Logo />
            </div>
            <div>
              <p className="eyebrow text-gold">{t('home.heroEyebrow')}</p>
              <h2 className="mt-2 font-display text-3xl leading-tight">{t('home.heroTitle')}</h2>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-cream/70">{t('home.heroSubtitle')}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                {[t('home.statListings'), t('home.statSellers'), '0% commission'].map((label) => (
                  <span key={label} className="flex items-center gap-1.5 rounded-full border border-cream/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider">
                    <BadgeCheck size={12} className="text-gold" /> {label}
                  </span>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-cream/40">Alger · Oran · Constantine · Tlemcen · Blida</p>
          </div>
        </div>
        <div className="p-6 sm:p-9">
          <div className="mb-6 lg:hidden">
            <Logo />
          </div>
          <h1 className="font-display text-2xl text-ink sm:text-3xl">{title}</h1>
          <p className="mt-1.5 text-sm text-muted">{subtitle}</p>
          {STATIC_PREVIEW && (
            <div className="mt-4">
              <Alert tone="info">{t('auth.localNotice')}</Alert>
            </div>
          )}
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-6 border-t border-line pt-4 text-center text-xs text-muted">{footer}</div>}
        </div>
      </div>
    </div>
  );
}

function PasswordInput({ id, value, onChange, placeholder, autoComplete }: { id: string; value: string; onChange: (v: string) => void; placeholder?: string; autoComplete?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? '••••••••'}
        autoComplete={autoComplete}
        className="input pe-10"
        required
      />
      <button type="button" onClick={() => setShow((v) => !v)} className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

export function LoginPage() {
  const { t } = useI18n();
  const { login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  usePageMeta({ title: t('auth.loginTitle'), description: t('auth.loginSubtitle') });

  const next = params.get('next');
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const user = await login(email, password);
      notify(t('auth.welcome'));
      if (next && next.startsWith('/')) navigate(next, { replace: true });
      else if (user.role === 'admin') navigate('/admin', { replace: true });
      else if (user.isSeller) navigate('/seller', { replace: true });
      else navigate('/account', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.invalidCredentials'));
    } finally {
      setBusy(false);
    }
  };

  const useDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Souq!Demo2026');
  };

  return (
    <AuthShell
      title={t('auth.loginTitle')}
      subtitle={t('auth.loginSubtitle')}
      footer={
        <>
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="font-semibold text-clay hover:underline">
            {t('nav.register')}
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <div>
          <label className="label" htmlFor="login-email">{t('auth.email')}</label>
          <div className="relative">
            <Mail size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
            <input id="login-email" type="email" autoComplete="email" required className="input ps-9" placeholder={t('auth.emailPlaceholder')} value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="login-password">{t('auth.password')}</label>
            <Link to="/forgot-password" className="mb-1.5 text-[11px] font-semibold text-clay hover:underline">
              {t('auth.forgot')}
            </Link>
          </div>
          <PasswordInput id="login-password" value={password} onChange={setPassword} autoComplete="current-password" />
        </div>
        <button type="submit" disabled={busy} className="btn btn-primary btn-block btn-lg">
          {busy ? t('common.loading') : t('auth.loginButton')}
          <ArrowRight size={16} className="rtl:rotate-180" />
        </button>
      </form>

      <div className="mt-5 rounded-xl border border-line bg-paper p-3.5">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
          <Sparkles size={12} /> {t('auth.demoAccounts')} · {t('auth.demoHint')}
        </p>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {[
            ['admin@souq.dz', 'Admin'],
            ['boutique.casbah@souq.dz', 'Atelier Casbah'],
            ['amina@souq.dz', 'Buyer · Amina'],
            ['retro.oran@souq.dz', 'Rétro Oran'],
          ].map(([demo, label]) => (
            <button key={demo} type="button" onClick={() => useDemo(demo)} className="rounded-lg border border-line bg-cream px-2.5 py-1.5 text-start text-[10px] hover:border-clay/40">
              <span className="block font-semibold text-ink-soft">{label}</span>
              <span className="block truncate text-muted">{demo}</span>
            </button>
          ))}
        </div>
      </div>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { t } = useI18n();
  const { register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirm: '',
    becomeSeller: params.get('intent') === 'seller',
    acceptTerms: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  usePageMeta({ title: t('auth.registerTitle'), description: t('auth.registerSubtitle') });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (form.password !== form.confirm) {
      setError(t('auth.passwordMismatch'));
      return;
    }
    if (!form.acceptTerms) {
      setError(t('auth.termsRequired'));
      return;
    }
    setBusy(true);
    try {
      const user = await register({
        fullName: form.fullName,
        email: form.email,
        phone: form.phone.replace(/\s/g, '') || undefined,
        password: form.password,
        becomeSeller: form.becomeSeller,
        acceptTerms: true,
      });
      notify(t('auth.welcome'));
      navigate(user.isSeller ? '/seller/listings/new' : '/account', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={t('auth.registerTitle')}
      subtitle={t('auth.registerSubtitle')}
      footer={
        <>
          {t('auth.haveAccount')}{' '}
          <Link to="/login" className="font-semibold text-clay hover:underline">
            {t('nav.login')}
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <div>
          <label className="label" htmlFor="reg-name">{t('auth.fullName')}</label>
          <div className="relative">
            <User size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
            <input id="reg-name" required minLength={2} maxLength={80} autoComplete="name" className="input ps-9" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="reg-email">{t('auth.email')}</label>
            <input id="reg-email" type="email" required autoComplete="email" className="input" placeholder={t('auth.emailPlaceholder')} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="reg-phone">{t('auth.phone')}</label>
            <input id="reg-phone" className="input" placeholder="0550 00 00 00" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <FieldError message={form.phone && !/^(\+213|0)[5-7]\d{8}$/.test(form.phone.replace(/\s/g, '')) ? 'Format : 05xx xx xx xx' : undefined} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="reg-password">{t('auth.password')}</label>
            <PasswordInput id="reg-password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} autoComplete="new-password" />
          </div>
          <div>
            <label className="label" htmlFor="reg-confirm">{t('auth.confirmPassword')}</label>
            <PasswordInput id="reg-confirm" value={form.confirm} onChange={(v) => setForm({ ...form, confirm: v })} autoComplete="new-password" />
          </div>
        </div>
        <p className="-mt-1 text-[11px] text-muted">{t('auth.passwordHint')}</p>

        <div className="space-y-2 rounded-xl border border-line bg-paper p-3.5">
          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-ink-soft">
            <input type="checkbox" className="mt-0.5 accent-[#b1502c]" checked={form.becomeSeller} onChange={(e) => setForm({ ...form, becomeSeller: e.target.checked })} />
            <span>
              <span className="font-semibold">{t('auth.sellerOptIn')}</span>
              <span className="mt-0.5 block text-[11px] text-muted">{t('home.sellerSub') ?? ''}</span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-ink-soft">
            <input type="checkbox" className="mt-0.5 accent-[#b1502c]" checked={form.acceptTerms} onChange={(e) => setForm({ ...form, acceptTerms: e.target.checked })} />
            <span>
              {t('auth.acceptTerms')}{' '}
              <Link to="/terms" className="font-semibold text-clay hover:underline">
                {t('footer.terms')}
              </Link>
            </span>
          </label>
        </div>

        <button type="submit" disabled={busy} className="btn btn-primary btn-block btn-lg">
          {busy ? t('common.loading') : t('auth.registerButton')}
          <ArrowRight size={16} className="rtl:rotate-180" />
        </button>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [devUrl, setDevUrl] = useState<string | null>(null);
  usePageMeta({ title: t('auth.forgotTitle') });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await api.post<{ devResetUrl?: string | null }>('/auth/forgot-password', { email });
      setSent(true);
      setDevUrl(data.devResetUrl ?? null);
    } catch (error) {
      setSent(true);
      setDevUrl(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={t('auth.forgotTitle')}
      subtitle={t('auth.forgotSubtitle')}
      footer={
        <Link to="/login" className="inline-flex items-center gap-1 font-semibold text-clay hover:underline">
          <ArrowLeft size={13} className="rtl:rotate-180" /> {t('nav.login')}
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4">
          <Alert tone="success">{t('auth.forgotSent')}</Alert>
          {devUrl && (
            <div className="rounded-xl border border-gold/40 bg-gold/10 p-4 text-xs">
              <p className="font-bold text-[#7a5a20]">{t('auth.devLink')}</p>
              <Link to={devUrl} className="mt-1.5 block break-all font-semibold text-clay underline">
                {window.location.origin}
                {devUrl}
              </Link>
            </div>
          )}
          <Link to="/login" className="btn btn-outline btn-block">{t('nav.login')}</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="forgot-email">{t('auth.email')}</label>
            <div className="relative">
              <Mail size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
              <input id="forgot-email" type="email" required className="input ps-9" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('auth.emailPlaceholder')} />
            </div>
          </div>
          <button type="submit" disabled={busy} className="btn btn-primary btn-block">
            <KeyRound size={15} /> {busy ? t('common.sending') : t('auth.forgotTitle')}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { notify } = useToast();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  usePageMeta({ title: t('auth.resetTitle') });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password !== confirm) {
      setError(t('auth.passwordMismatch'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.post('/auth/reset-password', { token, password });
      setDone(true);
      notify(t('auth.resetSuccess'));
      setTimeout(() => navigate('/login'), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title={t('auth.resetTitle')} subtitle={t('auth.passwordHint')}>
      {!token ? (
        <Alert tone="danger">{t('auth.forgotSent')}</Alert>
      ) : done ? (
        <Alert tone="success">{t('auth.resetSuccess')}</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          <div>
            <label className="label" htmlFor="reset-password">{t('auth.newPassword')}</label>
            <PasswordInput id="reset-password" value={password} onChange={setPassword} autoComplete="new-password" />
          </div>
          <div>
            <label className="label" htmlFor="reset-confirm">{t('auth.confirmPassword')}</label>
            <PasswordInput id="reset-confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" />
          </div>
          <button type="submit" disabled={busy} className="btn btn-primary btn-block">
            <Lock size={15} /> {busy ? t('common.saving') : t('auth.resetTitle')}
          </button>
          <p className="flex items-center gap-1.5 text-[11px] text-muted">
            <ShieldCheck size={12} className="text-olive" /> {t('auth.passwordHint')}
          </p>
        </form>
      )}
    </AuthShell>
  );
}
