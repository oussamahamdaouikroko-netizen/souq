import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Check, ChevronDown, Clock, Handshake, HeartHandshake, Mail, MapPin, MessageSquareQuote, PackageSearch, Phone, ShieldCheck, Sparkles, Store, Truck, Wallet } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { asset, STATIC_PREVIEW } from '../lib/asset';
import { useCatalog } from '../lib/catalog';
import { api } from '../lib/api';
import { useToast } from '../lib/toast';
import { Alert, Breadcrumbs, FieldError, SectionHeader } from '../components/ui';
import { usePageMeta } from '../lib/seo';

type Lang = 'fr' | 'ar' | 'en';
const pick = <T,>(map: Record<Lang, T>, locale: string): T => map[(locale as Lang) ?? 'fr'] ?? map.fr;

function PageHero({ eyebrow, title, subtitle, children }: { eyebrow: string; title: string; subtitle?: string; children?: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="border-b border-line bg-cream">
      <div className="container-page py-8 md:py-12">
        <Breadcrumbs items={[{ label: t('nav.home'), to: '/' }, { label: title }]} />
        <div className="max-w-3xl">
          <p className="eyebrow mb-2">{eyebrow}</p>
          <h1 className="h-display text-3xl text-ink sm:text-4xl md:text-5xl">{title}</h1>
          {subtitle && <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ ABOUT */

export function AboutPage() {
  const { t, locale } = useI18n();
  usePageMeta({ title: t('about.title'), description: t('about.subtitle') });
  const story = pick(
    {
      fr: [
        'SOUQ.COM est né d’un constat simple : en Algérie, les objets de qualité circulent déjà — dans les ateliers de la Casbah, les brocantes d’Oran, les maisons familiales de Constantine — mais ils restent invisibles en ligne.',
        'Nous avons construit une place de marché qui respecte ces objets et ceux qui les vendent. Pas de commission, pas de paiement factice : des annonces claires, des vendeurs identifiables, une messagerie intégrée et un paiement convenu directement entre acheteur et vendeur.',
        'Notre ambition : devenir la référence du vintage et de la seconde main au Maghreb, en commençant par l’Algérie, avec une interface en trois langues et une architecture prête pour l’international.',
      ],
      en: [
        'SOUQ.COM started from a simple observation: across Algeria, quality objects already circulate — in Casbah workshops, Oran flea markets, family homes in Constantine — yet they remain invisible online.',
        'So we built a marketplace that respects those objects and the people selling them. No commission, no fake payments: clear listings, identifiable sellers, built-in messaging and a payment agreed directly between buyer and seller.',
        'Our ambition is to become the reference for vintage and pre-owned goods across the Maghreb, starting with Algeria, with a trilingual interface and an architecture ready to scale internationally.',
      ],
      ar: [
        'وُلد SOUQ.COM من ملاحظة بسيطة: في الجزائر، القطع الجيدة تنتقل بالفعل — في ورشات القصبة، وأسواق وهران، وبيوت قسنطينة — لكنها تبقى غير مرئية على الإنترنت.',
        'بنينا سوقًا يحترم هذه القطع ومن يبيعها. بدون عمولات ولا دفع وهمي: إعلانات واضحة، بائعون معروفون، مراسلة مدمجة، ودفع يتم الاتفاق عليه مباشرة بين المشتري والبائع.',
        'طموحنا أن نصبح مرجع التحف والمستعمل في المغرب الكبير، بدءًا من الجزائر، بواجهة بثلاث لغات وبنية جاهزة للتوسع الدولي.',
      ],
    },
    locale,
  );

  const values = pick(
    {
      fr: [
        { icon: <ShieldCheck size={20} />, title: 'Confiance vérifiable', body: 'Des avis uniquement laissés après un achat terminé, des signalements traités par une équipe de modération et un historique public pour chaque boutique.' },
        { icon: <HeartHandshake size={20} />, title: 'Zéro commission', body: 'SOUQ ne prend aucune commission sur vos ventes. Vous fixez votre prix, vous négociez librement, vous encaissez directement.' },
        { icon: <Sparkles size={20} />, title: 'Le goût des belles pièces', body: 'Une sélection éditoriale : mobilier des années 60, appareils photo argentiques, textiles berbères, instruments et pièces de collection.' },
      ],
      en: [
        { icon: <ShieldCheck size={20} />, title: 'Verifiable trust', body: 'Reviews only after a completed purchase, reports handled by moderators and a public track record for every shop.' },
        { icon: <HeartHandshake size={20} />, title: 'Zero commission', body: 'SOUQ takes no commission on your sales. You set the price, negotiate freely and get paid directly.' },
        { icon: <Sparkles size={20} />, title: 'An eye for good pieces', body: 'An edited selection: 1960s furniture, film cameras, Berber textiles, instruments and collectibles.' },
      ],
      ar: [
        { icon: <ShieldCheck size={20} />, title: 'ثقة قابلة للتحقق', body: 'تقييمات تُكتب فقط بعد إتمام الشراء، وبلاغات يعالجها فريق مراقبة، وسجل عام لكل متجر.' },
        { icon: <HeartHandshake size={20} />, title: 'بدون عمولة', body: 'سوق لا يأخذ أي عمولة على مبيعاتك. تحدد سعرك، تتفاوض بحرية، وتقبض مباشرة.' },
        { icon: <Sparkles size={20} />, title: 'ذوق للقطع الجميلة', body: 'انتقاء تحريري: أثاث الستينيات، كاميرات الأفلام، المنسوجات البربرية، الآلات والمقتنيات.' },
      ],
    },
    locale,
  );

  return (
    <div>
      <PageHero eyebrow={t('brand.name')} title={t('about.title')} subtitle={t('about.subtitle')} />
      <div className="container-page grid gap-10 py-12 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="prose-souq">
          {story.map((paragraph, i) => (
            <p key={i} className={i === 0 ? 'text-lg leading-relaxed text-ink' : ''}>
              {paragraph}
            </p>
          ))}
          <div className="not-prose mt-8 grid grid-cols-3 gap-4">
            {[
              { value: '12', label: t('nav.categories') },
              { value: '3', label: t('common.language') },
              { value: '0%', label: 'Commission' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-line bg-cream p-4 text-center">
                <p className="font-display text-2xl font-semibold text-ink">{item.value}</p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-muted">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
        <aside className="space-y-4">
          <div className="card overflow-hidden">
            <img src={asset('/media/products/p09.webp')} alt="" className="h-48 w-full object-cover" loading="lazy" />
            <div className="p-5">
              <p className="font-display text-lg text-ink">Atelier Casbah</p>
              <p className="mt-1 text-xs text-muted">Alger · 20 ans de chine</p>
              <Link to="/store/atelier-casbah" className="btn btn-outline btn-sm mt-3">
                {t('product.visitStore')}
              </Link>
            </div>
          </div>
          <div className="rounded-2xl bg-ink p-5 text-cream">
            <p className="font-display text-lg">{t('home.ctaTitle')}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-cream/70">{t('home.ctaBody')}</p>
            <Link to="/register?intent=seller" className="btn btn-primary btn-sm mt-3">
              {t('home.ctaButton')}
            </Link>
          </div>
        </aside>
      </div>
      <div className="container-page pb-14">
        <div className="grid gap-4 md:grid-cols-3">
          {values.map((value) => (
            <div key={value.title} className="card p-5">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-clay/10 text-clay">{value.icon}</span>
              <h2 className="mt-3 font-display text-lg text-ink">{value.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{value.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ CONTACT */

export function ContactPage() {
  const { t, locale } = useI18n();
  const { settings } = useCatalog();
  const { notify } = useToast();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  usePageMeta({ title: t('contact.title'), description: t('contact.subtitle') });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post('/contact', form);
      setSent(true);
      setForm({ name: '', email: '', subject: '', message: '' });
      notify(t(STATIC_PREVIEW ? 'contact.savedLocal' : 'contact.sent'));
    } catch (error) {
      notify(error instanceof Error ? error.message : t('common.error'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHero eyebrow={t('nav.contact')} title={t('contact.title')} subtitle={t('contact.subtitle')} />
      <div className="container-page grid gap-6 py-10 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="font-display text-lg text-ink">{t('contact.support')}</h2>
            <ul className="mt-3 space-y-3 text-sm">
              <li className="flex items-center gap-3 text-ink-soft">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-sand text-clay"><Mail size={16} /></span>
                {String(settings.support_email ?? 'support@souq.dz')}
              </li>
              <li className="flex items-center gap-3 text-ink-soft">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-sand text-clay"><Phone size={16} /></span>
                {String(settings.support_phone ?? '+213 21 00 00 00')}
              </li>
              <li className="flex items-center gap-3 text-ink-soft">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-sand text-clay"><Clock size={16} /></span>
                {t('contact.hours')}
              </li>
              <li className="flex items-center gap-3 text-ink-soft">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-sand text-clay"><MapPin size={16} /></span>
                Alger, Algérie
              </li>
            </ul>
          </div>
          <div className="card p-5">
            <h2 className="font-display text-lg text-ink">{t('footer.faq')}</h2>
            <p className="mt-1.5 text-sm text-muted">{pick({ fr: 'Les réponses aux questions les plus fréquentes sont peut-être déjà là.', en: 'The answer to your question may already be there.', ar: 'قد تجد إجابة سؤالك هناك.' }, locale)}</p>
            <Link to="/faq" className="btn btn-outline btn-sm mt-3">{t('footer.faq')}</Link>
          </div>
        </div>

        <div className="card p-5 sm:p-6">
          {sent && <Alert tone="success" className="mb-5">{t(STATIC_PREVIEW ? 'contact.savedLocal' : 'contact.sent')}</Alert>}
          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="contact-name">{t('contact.name')}</label>
                <input id="contact-name" required minLength={2} maxLength={80} className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="contact-email">{t('auth.email')}</label>
                <input id="contact-email" type="email" required className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="contact-subject">{t('contact.subject')}</label>
              <input id="contact-subject" required minLength={3} maxLength={140} className="input" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="contact-message">{t('contact.message')}</label>
              <textarea id="contact-message" required minLength={10} rows={6} className="input resize-none" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
              <FieldError message={form.message.length > 0 && form.message.length < 10 ? '10 caractères minimum' : undefined} />
            </div>
            <button type="submit" disabled={busy} className="btn btn-primary">
              {busy ? t('common.sending') : t('common.send')}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ FAQ */

const FAQ_CONTENT: Record<Lang, { category: string; items: { q: string; a: string }[] }[]> = {
  fr: [
    {
      category: 'Acheter',
      items: [
        { q: 'Comment acheter un objet sur SOUQ ?', a: 'Ouvrez l’annonce, vérifiez l’état et la localisation, puis cliquez sur « Commander » pour envoyer une demande au vendeur ou sur « Contacter le vendeur » pour discuter avant de vous engager. Le vendeur confirme la disponibilité, puis vous convenez du mode de remise.' },
        { q: 'Le paiement en ligne est-il disponible ?', a: 'Pas encore. SOUQ ne traite aucun paiement pour le moment : vous payez à la livraison ou en main propre. Les options BaridiMob et CIB sont prévues dans l’architecture et seront activées avec un prestataire agréé.' },
        { q: 'Puis-je retourner un article ?', a: 'Les retours sont convenus directement avec le vendeur avant l’achat. Nous recommandons d’inspecter l’objet en main propre et de demander des photos supplémentaires pour les pièces coûteuses.' },
      ],
    },
    {
      category: 'Vendre',
      items: [
        { q: 'Comment publier une annonce ?', a: 'Créez un compte, cliquez sur « Publier une annonce » et remplissez le formulaire : titre, description, catégorie, état, prix, photos et localisation. Votre boutique est créée automatiquement à la première annonce.' },
        { q: 'Combien coûte la publication ?', a: 'Rien. La publication et la vente sont gratuites, sans commission. Une annonce reste en ligne 60 jours et peut être renouvelée en un clic.' },
        { q: 'Comment être payé ?', a: 'Le paiement se fait directement entre vous et l’acheteur (espèces à la remise, virement, BaridiMob). SOUQ ne détient jamais les fonds.' },
      ],
    },
    {
      category: 'Compte & sécurité',
      items: [
        { q: 'Comment réinitialiser mon mot de passe ?', a: 'Sur la page de connexion, cliquez sur « Mot de passe oublié ? ». En production, un lien sécurisé valable une heure est envoyé par e-mail. En environnement de démonstration, le lien s’affiche directement à l’écran.' },
        { q: 'Qui peut voir mon numéro de téléphone ?', a: 'Votre numéro n’est affiché qu’aux utilisateurs connectés, et uniquement si vous avez choisi l’option téléphone dans votre annonce. Vous pouvez rester en messagerie uniquement.' },
        { q: 'Comment signaler une annonce suspecte ?', a: 'Cliquez sur l’icône de drapeau sur la page de l’annonce et choisissez un motif. Chaque signalement est examiné par notre équipe de modération et suivi dans un journal d’audit.' },
      ],
    },
  ],
  en: [
    {
      category: 'Buying',
      items: [
        { q: 'How do I buy an item on SOUQ?', a: 'Open the listing, check its condition and location, then click “Place an order” to send a request to the seller, or “Contact seller” to ask questions first. The seller confirms availability and you agree on how to hand over the item.' },
        { q: 'Is online payment available?', a: 'Not yet. SOUQ does not process any payment today: you pay on delivery or in person. BaridiMob and CIB options are already designed in the architecture and will be enabled with a licensed provider.' },
        { q: 'Can I return an item?', a: 'Returns are agreed directly with the seller before buying. We recommend inspecting the item in person and asking for extra photos for expensive pieces.' },
      ],
    },
    {
      category: 'Selling',
      items: [
        { q: 'How do I publish a listing?', a: 'Create an account, click “New listing” and fill in the form: title, description, category, condition, price, photos and location. Your shop is created automatically with your first listing.' },
        { q: 'How much does publishing cost?', a: 'Nothing. Publishing and selling are free, with no commission. Listings stay online for 60 days and can be renewed in one click.' },
        { q: 'How do I get paid?', a: 'Payment happens directly between you and the buyer (cash on handover, bank transfer, BaridiMob). SOUQ never holds the funds.' },
      ],
    },
    {
      category: 'Account & safety',
      items: [
        { q: 'How do I reset my password?', a: 'On the sign-in page, click “Forgot password?”. In production a secure link valid for one hour is emailed to you. In the demo environment the link is shown on screen.' },
        { q: 'Who can see my phone number?', a: 'Your number is only shown to signed-in users, and only if you selected the phone option on your listing. You can stay messaging-only.' },
        { q: 'How do I report a suspicious listing?', a: 'Click the flag icon on the listing page and choose a reason. Every report is reviewed by our moderation team and tracked in an audit log.' },
      ],
    },
  ],
  ar: [
    {
      category: 'الشراء',
      items: [
        { q: 'كيف أشتري قطعة على سوق؟', a: 'افتح الإعلان، تحقق من الحالة والموقع، ثم اضغط «اطلب الآن» لإرسال طلب إلى البائع، أو «تواصل مع البائع» لطرح الأسئلة. يؤكد البائع التوفر ثم تتفقان على طريقة التسليم.' },
        { q: 'هل الدفع الإلكتروني متوفر؟', a: 'ليس بعد. لا يعالج سوق أي دفع حاليًا: تدفع عند التسليم أو يدًا بيد. خيارات بريدي موب وCIB مصممة في البنية وستُفعّل مع مزود معتمد.' },
        { q: 'هل يمكنني إرجاع قطعة؟', a: 'الإرجاع يُتفق عليه مباشرة مع البائع قبل الشراء. ننصح بفحص القطعة يدًا بيد وطلب صور إضافية للقطع الثمينة.' },
      ],
    },
    {
      category: 'البيع',
      items: [
        { q: 'كيف أنشر إعلانًا؟', a: 'أنشئ حسابًا، اضغط «نشر إعلان» واملأ النموذج: العنوان، الوصف، القسم، الحالة، السعر، الصور والموقع. يُنشأ متجرك تلقائيًا عند أول إعلان.' },
        { q: 'كم تكلفة النشر؟', a: 'لا شيء. النشر والبيع مجانيان بدون عمولة. يبقى الإعلان 60 يومًا ويمكن تجديده بضغطة واحدة.' },
        { q: 'كيف أتقاضى المال؟', a: 'الدفع يتم مباشرة بينك وبين المشتري (نقدًا عند التسليم، تحويل بنكي، بريدي موب). سوق لا يحتفظ بالأموال أبدًا.' },
      ],
    },
    {
      category: 'الحساب والأمان',
      items: [
        { q: 'كيف أعيد تعيين كلمة المرور؟', a: 'في صفحة الدخول اضغط «نسيت كلمة المرور؟». في الإنتاج يُرسل رابط آمن صالح لساعة عبر البريد. في بيئة العرض يظهر الرابط على الشاشة.' },
        { q: 'من يرى رقم هاتفي؟', a: 'يظهر رقمك فقط للمستخدمين المسجلين، وفقط إذا اخترت خيار الهاتف في إعلانك. يمكنك الاكتفاء بالمراسلة.' },
        { q: 'كيف أبلّغ عن إعلان مشبوه؟', a: 'اضغط أيقونة العلم في صفحة الإعلان واختر السبب. يراجع فريق المراقبة كل بلاغ ويُسجل في سجل تدقيق.' },
      ],
    },
  ],
};

export function FaqPage() {
  const { t, locale } = useI18n();
  const { settings } = useCatalog();
  usePageMeta({ title: t('faq.title'), description: t('faq.subtitle'), jsonLd: { '@context': 'https://schema.org', '@type': 'FAQPage' } });
  const content = pick(FAQ_CONTENT, locale);

  return (
    <div>
      <PageHero eyebrow={t('nav.faq')} title={t('faq.title')} subtitle={t('faq.subtitle')} />
      <div className="container-page grid gap-6 py-10 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="space-y-7">
          {content.map((group) => (
            <section key={group.category}>
              <h2 className="mb-3 flex items-center gap-2 font-display text-xl text-ink">
                <MessageSquareQuote size={18} className="text-clay" /> {group.category}
              </h2>
              <div className="space-y-2">
                {group.items.map((item) => (
                  <details key={item.q} className="group rounded-xl border border-line bg-cream px-4 py-3 open:shadow-soft">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-ink">
                      {item.q}
                      <ChevronDown size={16} className="shrink-0 text-muted transition group-open:rotate-180" />
                    </summary>
                    <p className="mt-2.5 text-sm leading-relaxed text-muted">{item.a}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
        <aside className="space-y-4">
          <div className="card p-5">
            <h2 className="font-display text-lg text-ink">{t('contact.title')}</h2>
            <p className="mt-1.5 text-sm text-muted">{t('contact.subtitle')}</p>
            <a href={`mailto:${settings.support_email ?? 'support@souq.dz'}`} className="btn btn-primary btn-sm mt-3">
              <Mail size={14} /> {String(settings.support_email ?? 'support@souq.dz')}
            </a>
          </div>
          <div className="rounded-2xl bg-clay/10 p-5">
            <p className="flex items-center gap-2 font-display text-base text-clay-dark"><ShieldCheck size={17} /> {t('product.safetyTitle')}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{t('product.safetyBody')}</p>
            <Link to="/safety" className="btn btn-outline btn-sm mt-3">{t('nav.safety')}</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ SAFETY */

export function SafetyPage() {
  const { t, locale } = useI18n();
  usePageMeta({ title: t('safety.title'), description: t('safety.subtitle') });
  const content = pick(
    {
      fr: {
        rules: [
          { icon: <PackageSearch size={19} />, title: 'Vérifiez avant de payer', body: 'Demandez des photos récentes, l’état réel, les dimensions et, pour l’électronique, une vidéo de fonctionnement. Inspectez l’objet en main propre quand c’est possible.' },
          { icon: <MapPin size={19} />, title: 'Rencontrez-vous dans un lieu public', body: 'Privilégiez un lieu fréquenté et éclairé, en journée. Pour les objets volumineux, faites-vous accompagner.' },
          { icon: <Wallet size={19} />, title: 'Payez au moment de la remise', body: 'Ne versez jamais d’acompte à distance, surtout via un service de transfert non traçable. SOUQ ne demande jamais de paiement par message.' },
          { icon: <Truck size={19} />, title: 'Convenez de la livraison par écrit', body: 'Gardez la conversation SOUQ : elle conserve le produit, le prix et les engagements du vendeur, et sert de preuve en cas de litige.' },
        ],
        warnings: [
          'Un vendeur qui refuse toute photo supplémentaire ou toute remise en main propre.',
          'Un prix anormalement bas par rapport au marché.',
          'Une demande de paiement avant toute vérification, ou de communication sur une messagerie externe.',
          'Un lien de paiement envoyé par message : SOUQ n’en envoie jamais.',
        ],
        sellers: [
          'Décrivez honnêtement les défauts : les photos doivent correspondre à l’objet livré.',
          'Répondez rapidement et gardez les échanges dans la messagerie SOUQ.',
          'Marquez l’annonce comme vendue dès la transaction conclue.',
          'Ne partagez jamais les coordonnées d’un acheteur avec des tiers.',
        ],
      },
      en: {
        rules: [
          { icon: <PackageSearch size={19} />, title: 'Check before paying', body: 'Ask for recent photos, the real condition, dimensions and, for electronics, a short video showing it working. Inspect in person whenever possible.' },
          { icon: <MapPin size={19} />, title: 'Meet in a public place', body: 'Choose a busy, well-lit location during the day. Bring someone with you for bulky items.' },
          { icon: <Wallet size={19} />, title: 'Pay at handover', body: 'Never send a deposit remotely, especially via an untraceable transfer service. SOUQ never asks for payment by message.' },
          { icon: <Truck size={19} />, title: 'Agree delivery in writing', body: 'Keep the SOUQ conversation: it records the item, price and the seller’s commitments, and is useful evidence if a dispute arises.' },
        ],
        warnings: [
          'A seller refusing extra photos or a face-to-face handover.',
          'A price far below market value.',
          'A payment request before any inspection, or pressure to move to an external messenger.',
          'A payment link sent by message: SOUQ never sends one.',
        ],
        sellers: [
          'Describe flaws honestly: photos must match the item delivered.',
          'Reply quickly and keep conversations inside SOUQ messaging.',
          'Mark the listing as sold as soon as the deal is closed.',
          'Never share a buyer’s details with third parties.',
        ],
      },
      ar: {
        rules: [
          { icon: <PackageSearch size={19} />, title: 'افحص قبل الدفع', body: 'اطلب صورًا حديثة، الحالة الحقيقية، الأبعاد، وللإلكترونيات فيديو قصير يثبت عملها. افحص القطعة يدًا بيد عندما يكون ذلك ممكنًا.' },
          { icon: <MapPin size={19} />, title: 'التقيا في مكان عام', body: 'اختر مكانًا مزدحمًا ومضاءً في النهار. خذ معك شخصًا في القطع الكبيرة.' },
          { icon: <Wallet size={19} />, title: 'ادفع عند التسليم', body: 'لا ترسل أي عربون عن بعد، خصوصًا عبر خدمة تحويل غير قابلة للتتبع. سوق لا يطلب أي دفع عبر الرسائل.' },
          { icon: <Truck size={19} />, title: 'اتفقا على التسليم كتابيًا', body: 'احتفظ بمحادثة سوق: تسجل القطعة والسعر والتزامات البائع، وتفيد كدليل عند الخلاف.' },
        ],
        warnings: [
          'بائع يرفض صورًا إضافية أو التسليم يدًا بيد.',
          'سعر أقل بكثير من قيمة السوق.',
          'طلب دفع قبل أي فحص، أو ضغط للانتقال إلى تطبيق مراسلة خارجي.',
          'رابط دفع يُرسل في رسالة: سوق لا يرسل روابط دفع أبدًا.',
        ],
        sellers: [
          'صف العيوب بصدق: يجب أن تطابق الصور القطعة المسلّمة.',
          'أجب بسرعة وأبقِ المحادثات داخل مراسلة سوق.',
          'علّم الإعلان كمبيع فور إتمام الصفقة.',
          'لا تشارك بيانات المشتري مع أطراف ثالثة.',
        ],
      },
    },
    locale,
  );

  return (
    <div>
      <PageHero eyebrow={t('nav.safety')} title={t('safety.title')} subtitle={t('safety.subtitle')} />
      <div className="container-page py-10">
        <div className="grid gap-4 sm:grid-cols-2">
          {content.rules.map((rule) => (
            <div key={rule.title} className="card p-5">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-olive/10 text-olive">{rule.icon}</span>
              <h2 className="mt-3 font-display text-lg text-ink">{rule.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{rule.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-clay/25 bg-clay/5 p-5">
            <h2 className="flex items-center gap-2 font-display text-lg text-clay-dark">
              <AlertTriangle size={18} /> {pick({ fr: 'Signaux d’alerte', en: 'Red flags', ar: 'إشارات تحذيرية' }, locale)}
            </h2>
            <ul className="mt-3 space-y-2.5">
              {content.warnings.map((warning) => (
                <li key={warning} className="flex gap-2 text-sm leading-relaxed text-ink-soft">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-clay" />
                  {warning}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-olive/25 bg-olive/5 p-5">
            <h2 className="flex items-center gap-2 font-display text-lg text-olive">
              <Store size={18} /> {pick({ fr: 'Bonnes pratiques vendeur', en: 'Good seller habits', ar: 'عادات البائع الجيد' }, locale)}
            </h2>
            <ul className="mt-3 space-y-2.5">
              {content.sellers.map((rule) => (
                <li key={rule} className="flex gap-2 text-sm leading-relaxed text-ink-soft">
                  <Check size={15} className="mt-0.5 shrink-0 text-olive" />
                  {rule}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 rounded-2xl border border-line bg-cream p-5 text-center">
          <Handshake size={22} className="mx-auto text-clay" />
          <p className="mt-2 font-display text-lg text-ink">{pick({ fr: 'Un doute ? Contactez-nous avant de payer.', en: 'In doubt? Contact us before paying.', ar: 'هل لديك شك؟ اتصل بنا قبل الدفع.' }, locale)}</p>
          <Link to="/contact" className="btn btn-primary btn-sm mt-3">{t('contact.title')}</Link>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ LEGAL */

const LEGAL: Record<'privacy' | 'terms', Record<Lang, { title: string; intro: string; sections: { heading: string; body: string[] }[] }>> = {
  privacy: {
    fr: {
      title: 'Politique de confidentialité',
      intro: 'SOUQ.COM collecte le minimum de données nécessaires pour faire fonctionner la place de marché. Cette politique explique quelles données nous traitons, pourquoi, et quels sont vos droits.',
      sections: [
        { heading: 'Données collectées', body: ['Lors de la création de compte : nom, adresse e-mail, mot de passe chiffré (PBKDF2-SHA256), téléphone facultatif et langue préférée.', 'Lors d’une annonce ou d’une commande : description du produit, prix, photos, ville et coordonnées de livraison que vous fournissez.', 'Techniques : adresse IP et agent utilisateur pour la sécurité, la limitation de débit et la prévention de la fraude.'] },
        { heading: 'Utilisation des données', body: ['Afficher vos annonces, permettre les échanges avec les acheteurs, gérer les commandes, les avis et la modération.', 'Nous n’utilisons pas vos données pour de la publicité ciblée et ne les vendons à aucun tiers.'] },
        { heading: 'Conservation et sécurité', body: ['Les mots de passe ne sont jamais stockés en clair. Les sessions sont révocables et expirent après 30 jours.', 'Les annonces supprimées et comptes fermés sont conservés de manière minimale pour la sécurité et les obligations légales, puis purgés.'] },
        { heading: 'Vos droits', body: ['Vous pouvez modifier vos informations depuis « Mon profil », supprimer votre compte depuis les paramètres, et nous contacter pour toute demande d’accès ou de rectification.'] },
        { heading: 'Cookies', body: ['Un cookie de session httpOnly, SameSite=Lax, est utilisé pour l’authentification. Vos préférences de langue sont stockées localement dans votre navigateur. Aucun cookie publicitaire n’est utilisé.'] },
      ],
    },
    en: {
      title: 'Privacy policy',
      intro: 'SOUQ.COM collects the minimum data needed to operate the marketplace. This policy explains what we process, why, and what your rights are.',
      sections: [
        { heading: 'Data we collect', body: ['At registration: name, email address, hashed password (PBKDF2-SHA256), optional phone number and preferred language.', 'When listing or ordering: product description, price, photos, city and delivery details you provide.', 'Technical: IP address and user agent for security, rate limiting and fraud prevention.'] },
        { heading: 'How we use it', body: ['Show your listings, enable buyer conversations, manage orders, reviews and moderation.', 'We do not use your data for targeted advertising and never sell it to third parties.'] },
        { heading: 'Retention and security', body: ['Passwords are never stored in plain text. Sessions are revocable and expire after 30 days.', 'Deleted listings and closed accounts are kept minimally for security and legal obligations, then purged.'] },
        { heading: 'Your rights', body: ['You can update your information under “My profile”, delete your account from settings, and contact us for any access or correction request.'] },
        { heading: 'Cookies', body: ['An httpOnly, SameSite=Lax session cookie is used for authentication. Your language preference is stored locally in your browser. No advertising cookies are used.'] },
      ],
    },
    ar: {
      title: 'سياسة الخصوصية',
      intro: 'يجمع SOUQ.COM الحد الأدنى من البيانات اللازمة لتشغيل السوق. توضح هذه السياسة ما نعالجه، ولماذا، وما هي حقوقك.',
      sections: [
        { heading: 'البيانات التي نجمعها', body: ['عند التسجيل: الاسم، البريد الإلكتروني، كلمة مرور مشفرة (PBKDF2-SHA256)، رقم هاتف اختياري واللغة المفضلة.', 'عند النشر أو الطلب: وصف المنتج، السعر، الصور، المدينة وتفاصيل التسليم التي تقدمها.', 'تقنيًا: عنوان IP ومعرف المتصفح للأمان وتحديد المعدل ومنع الاحتيال.'] },
        { heading: 'كيف نستخدمها', body: ['عرض إعلاناتك، تمكين المحادثات، إدارة الطلبات والتقييمات والمراقبة.', 'لا نستخدم بياناتك للإعلانات المستهدفة ولا نبيعها لأي طرف ثالث.'] },
        { heading: 'الاحتفاظ والأمان', body: ['لا تُخزن كلمات المرور أبدأ بنص واضح. الجلسات قابلة للإلغاء وتنتهي بعد 30 يومًا.', 'الإعلانات المحذوفة والحسابات المغلقة تُحفظ بشكل أدنى للأمان والالتزامات القانونية ثم تُحذف.'] },
        { heading: 'حقوقك', body: ['يمكنك تحديث معلوماتك من «ملفي الشخصي»، حذف حسابك من الإعدادات، والتواصل معنا لأي طلب وصول أو تصحيح.'] },
        { heading: 'ملفات تعريف الارتباط', body: ['يُستخدم ملف جلسة httpOnly وSameSite=Lax للمصادقة. تُخزن تفضيلات اللغة محليًا في متصفحك. لا تُستخدم ملفات إعلانية.'] },
      ],
    },
  },
  terms: {
    fr: {
      title: 'Conditions générales d’utilisation',
      intro: 'En utilisant SOUQ.COM, vous acceptez les présentes conditions. Elles encadrent la publication d’annonces, les échanges entre utilisateurs et les responsabilités de chacun.',
      sections: [
        { heading: 'Objet du service', body: ['SOUQ.COM est une place de marché qui met en relation acheteurs et vendeurs particuliers ou professionnels. SOUQ n’est pas partie aux transactions et n’encaisse aucun paiement pour le moment.', 'Les objets sont vendus directement par les vendeurs, qui restent responsables de leur description, de leur conformité et de leur livraison.'] },
        { heading: 'Compte utilisateur', body: ['Vous devez fournir des informations exactes et protéger vos identifiants. Un compte peut acheter et vendre.', 'Toute activité frauduleuse, usurpation ou tentative de contournement de la modération entraîne la suspension du compte.'] },
        { heading: 'Contenus interdits', body: ['Sont interdits : produits contrefaits, armes, stupéfiants, espèces protégées, documents officiels, contenus illégaux ou trompeurs.', 'Les annonces peuvent être retirées sans préavis et les signalements sont conservés dans un journal d’audit.'] },
        { heading: 'Prix et transactions', body: ['Les prix sont exprimés en dinars algériens (DZD), toutes taxes comprises lorsqu’applicable.', 'Le paiement s’effectue à la livraison ou en main propre. Les méthodes BaridiMob et CIB seront proposées via un prestataire agréé.'] },
        { heading: 'Avis et évaluations', body: ['Seuls les acheteurs ayant terminé une commande peuvent publier un avis. Les faux avis et manipulations sont supprimés.', 'Les vendeurs peuvent répondre publiquement à un avis, une seule fois.'] },
        { heading: 'Responsabilité et droit applicable', body: ['SOUQ met en œuvre des moyens raisonnables pour assurer la disponibilité et la sécurité du service, sans garantie d’absence d’interruption.', 'Les présentes conditions sont soumises au droit algérien. Tout litige sera soumis aux tribunaux compétents d’Alger.'] },
      ],
    },
    en: {
      title: 'Terms of service',
      intro: 'By using SOUQ.COM you accept these terms. They govern listing publication, exchanges between users and each party’s responsibilities.',
      sections: [
        { heading: 'Scope of service', body: ['SOUQ.COM is a marketplace connecting buyers with private or professional sellers. SOUQ is not a party to transactions and does not process payments at this stage.', 'Items are sold directly by sellers, who remain responsible for their description, compliance and delivery.'] },
        { heading: 'User account', body: ['You must provide accurate information and protect your credentials. One account can buy and sell.', 'Fraudulent activity, impersonation or attempts to bypass moderation lead to suspension.'] },
        { heading: 'Prohibited content', body: ['Prohibited: counterfeit goods, weapons, drugs, protected species, official documents, illegal or misleading content.', 'Listings may be removed without notice and reports are kept in an audit log.'] },
        { heading: 'Prices and transactions', body: ['Prices are stated in Algerian dinars (DZD), inclusive of applicable taxes.', 'Payment happens on delivery or in person. BaridiMob and CIB will be offered through a licensed provider.'] },
        { heading: 'Reviews', body: ['Only buyers with a completed order may publish a review. Fake reviews and manipulation are removed.', 'Sellers may reply publicly to a review once.'] },
        { heading: 'Liability and governing law', body: ['SOUQ uses reasonable means to keep the service available and secure, without guaranteeing uninterrupted operation.', 'These terms are governed by Algerian law. Disputes fall under the competent courts of Algiers.'] },
      ],
    },
    ar: {
      title: 'شروط الاستخدام',
      intro: 'باستخدامك SOUQ.COM فإنك توافق على هذه الشروط التي تنظم نشر الإعلانات والتبادلات بين المستخدمين ومسؤوليات كل طرف.',
      sections: [
        { heading: 'نطاق الخدمة', body: ['SOUQ.COM سوق يربط المشترين ببائعين أفراد أو مهنيين. سوق ليس طرفًا في المعاملات ولا يعالج أي دفع في هذه المرحلة.', 'تُباع القطع مباشرة من البائعين الذين يبقون مسؤولين عن الوصف والمطابقة والتسليم.'] },
        { heading: 'حساب المستخدم', body: ['يجب تقديم معلومات صحيحة وحماية بيانات الدخول. يمكن لحساب واحد أن يبيع ويشتري.', 'أي نشاط احتيالي أو انتحال أو محاولة تجاوز المراقبة يؤدي إلى تعليق الحساب.'] },
        { heading: 'المحتوى المحظور', body: ['يحظر: المنتجات المقلدة، الأسلحة، المخدرات، الأنواع المحمية، الوثائق الرسمية، المحتوى غير القانوني أو المضلل.', 'يمكن حذف الإعلانات دون إشعار ويُحفظ سجل البلاغات في سجل تدقيق.'] },
        { heading: 'الأسعار والمعاملات', body: ['تُعبر الأسعار بالدينار الجزائري (DZD) شاملة الضرائب المطبقة.', 'الدفع يتم عند التسليم أو يدًا بيد. ستُتاح بريدي موب وCIB عبر مزود معتمد.'] },
        { heading: 'التقييمات', body: ['يمكن فقط للمشترين الذين أتموا طلبًا نشر تقييم. تُحذف التقييمات المزيفة والتلاعب.', 'يمكن للبائع الرد علنًا على التقييم مرة واحدة.'] },
        { heading: 'المسؤولية والقانون المطبق', body: ['يبذل سوق وسائل معقولة لضمان توفر الخدمة وأمانها دون ضمان عدم الانقطاع.', 'تخضع هذه الشروط للقانون الجزائري، وتختص محاكم الجزائر بالنزاعات.'] },
      ],
    },
  },
};

function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const { t, locale } = useI18n();
  const data = pick(LEGAL[kind], locale);
  usePageMeta({ title: data.title, description: data.intro });
  return (
    <div>
      <PageHero eyebrow={t('footer.legal')} title={data.title} subtitle={t(kind === 'privacy' ? 'privacy.updated' : 'terms.updated')} />
      <div className="container-page max-w-3xl py-10">
        <p className="text-sm leading-relaxed text-ink-soft">{data.intro}</p>
        <div className="prose-souq mt-6">
          {data.sections.map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              {section.body.map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </section>
          ))}
        </div>
        <div className="mt-8 rounded-xl border border-line bg-cream p-4 text-xs text-muted">
          {pick({ fr: 'Une question sur ce document ?', en: 'A question about this document?', ar: 'سؤال حول هذا المستند؟' }, locale)}{' '}
          <Link to="/contact" className="font-semibold text-clay hover:underline">
            {t('contact.title')}
          </Link>
        </div>
      </div>
    </div>
  );
}

export const PrivacyPage = () => <LegalPage kind="privacy" />;
export const TermsPage = () => <LegalPage kind="terms" />;
