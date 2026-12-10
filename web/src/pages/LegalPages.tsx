import { Link } from 'react-router-dom';
import { FileText, ShieldCheck } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { Breadcrumbs } from '../components/ui';
import { usePageMeta } from '../lib/seo';

type Lang = 'fr' | 'ar' | 'en';
const pick = <T,>(map: Record<Lang, T>, locale: string): T => map[(locale as Lang) ?? 'fr'] ?? map.fr;

interface Section {
  title: string;
  body: string[];
}

function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const { t, locale } = useI18n();
  usePageMeta({
    title: kind === 'privacy' ? t('footer.privacy') : t('footer.terms'),
    description: kind === 'privacy' ? t('privacy.subtitle') : t('terms.subtitle'),
  });

  const sections = pick<Section[]>(
    kind === 'privacy'
      ? {
          fr: [
            { title: '1. Responsable du traitement', body: ['SOUQ.COM est une place de marché algérienne. Le responsable du traitement est l’équipe SOUQ, joignable à support@souq.dz. Cette politique s’applique à toutes les pages du site et à l’API mobile.'] },
            { title: '2. Données collectées', body: ['Compte : nom, adresse e-mail, numéro de téléphone, ville et wilaya, mot de passe stocké uniquement sous forme de condensat PBKDF2 salé.', 'Activité : annonces publiées, favoris, messages, commandes, avis et signalements. Les messages sont conservés pour permettre le suivi des litiges.', 'Technique : adresse IP et agent utilisateur pour la sécurité, la limitation de débit et la prévention de la fraude. Les mots de passe, jetons de session et secrets ne sont jamais exposés dans le code frontend.'] },
            { title: '3. Base légale et finalité', body: ['Les données sont traitées pour exécuter le service demandé (contrat), respecter nos obligations légales, et protéger la plateforme contre les abus (intérêt légitime). Nous ne vendons ni ne louons vos données.'] },
            { title: '4. Durée de conservation', body: ['Le compte et son contenu sont conservés tant que le compte est actif. Une suppression de compte est disponible dans Paramètres ; les annonces sont retirées et les données personnelles pseudonymisées, tandis que les journaux de sécurité et les commandes sont conservés la durée légale nécessaire.'] },
            { title: '5. Cookies et mesure d’audience', body: ['Un cookie de session httpOnly `souq_session` assure la connexion. Un cookie `souq_locale` mémorise la langue choisie. Aucun cookie publicitaire ni traceur tiers n’est utilisé.'] },
            { title: '6. Hébergement et sous-traitants', body: ['Le site est hébergé sur Cloudflare (Workers, D1, R2) et le code source est conservé sur GitHub. Ces prestataires agissent en qualité de sous-traitants techniques. Aucun service de paiement n’est connecté : les paiements sont convenus directement entre acheteur et vendeur.'] },
            { title: '7. Vos droits', body: ['Vous pouvez accéder à vos données, les corriger, les exporter ou demander leur suppression en écrivant à support@souq.dz. Une réponse est apportée dans un délai de 30 jours. Vous pouvez également saisir l’autorité nationale de protection des données personnelles.'] },
            { title: '8. Sécurité', body: ['Mots de passe hachés avec PBKDF2-SHA256 (210 000 itérations), sessions à jeton aléatoire haché, contrôle d’accès par rôle côté serveur, validation systématique des entrées, protection CSRF sur les requêtes authentifiées par cookie, limitation de débit et journaux d’audit administrateur.'] },
          ],
          en: [
            { title: '1. Data controller', body: ['SOUQ.COM is an Algerian marketplace. The data controller is the SOUQ team, reachable at support@souq.dz. This policy applies to every page of the site and to the API.'] },
            { title: '2. Data we collect', body: ['Account: name, email address, phone number, city and wilaya, and a password stored only as a salted PBKDF2 hash.', 'Activity: listings, favourites, messages, orders, reviews and reports. Messages are retained so disputes can be investigated.', 'Technical: IP address and user agent for security, rate limiting and fraud prevention. Passwords, session tokens and secrets are never exposed in frontend code.'] },
            { title: '3. Legal basis and purpose', body: ['Data is processed to deliver the requested service (contract), to meet legal obligations, and to protect the platform from abuse (legitimate interest). We never sell or rent your data.'] },
            { title: '4. Retention', body: ['Your account and its content are kept while the account is active. Account deletion is available in Settings; listings are removed and personal data is pseudonymised, while security logs and orders are kept for the legally required period.'] },
            { title: '5. Cookies and analytics', body: ['An httpOnly `souq_session` cookie keeps you signed in. A `souq_locale` cookie remembers your language. No advertising cookies or third-party trackers are used.'] },
            { title: '6. Hosting and processors', body: ['The site runs on Cloudflare (Workers, D1, R2) and the source code is hosted on GitHub. These providers act as technical processors. No payment provider is connected: payments are agreed directly between buyer and seller.'] },
            { title: '7. Your rights', body: ['You may access, correct or export your data, or request deletion, by writing to support@souq.dz. We answer within 30 days. You may also contact the national personal data protection authority.'] },
            { title: '8. Security', body: ['PBKDF2-SHA256 password hashing (210,000 iterations), hashed random session tokens, server-side role checks, systematic input validation, CSRF protection for cookie-authenticated requests, rate limiting and administrator audit logs.'] },
          ],
          ar: [
            { title: '1. المسؤول عن المعالجة', body: ['سوق منصة جزائرية للبيع والشراء. المسؤول عن معالجة البيانات هو فريق سوق، ويمكن التواصل عبر support@souq.dz. تنطبق هذه السياسة على كل صفحات الموقع وعلى الواجهة البرمجية.'] },
            { title: '2. البيانات التي نجمعها', body: ['الحساب: الاسم، البريد الإلكتروني، رقم الهاتف، المدينة والولاية، وكلمة مرور تُخزَّن فقط كبصمة PBKDF2 مملّحة.', 'النشاط: الإعلانات، المفضلة، الرسائل، الطلبات، التقييمات والبلاغات. تُحفظ الرسائل للتحقق من النزاعات.', 'البيانات التقنية: عنوان IP ومعرف المتصفح لأغراض الأمان وتحديد المعدل ومكافحة الاحتيال. لا تُكشف كلمات المرور ورموز الجلسات والأسرار في كود الواجهة.'] },
            { title: '3. الأساس القانوني والغرض', body: ['تُعالج البيانات لتنفيذ الخدمة المطلوبة (العقد)، والوفاء بالالتزامات القانونية، وحماية المنصة من الإساءة (المصلحة المشروعة). لا نبيع بياناتك ولا نؤجرها.'] },
            { title: '4. مدة الحفظ', body: ['يُحفظ الحساب ومحتواه ما دام نشطًا. يمكن حذف الحساب من الإعدادات؛ تُحذف الإعلانات وتُجعل البيانات الشخصية مجهولة، بينما تُحفظ سجلات الأمان والطلبات للمدة القانونية.'] },
            { title: '5. الكوكيز والقياس', body: ['كوكي الجلسة httpOnly باسم `souq_session` يحفظ تسجيل الدخول، وكوكي `souq_locale` يتذكر اللغة. لا نستخدم أي كوكيز إعلانية أو متتبعات خارجية.'] },
            { title: '6. الاستضافة والمعالجون', body: ['يُستضاف الموقع على Cloudflare (Workers, D1, R2) ويُحفظ الكود المصدري على GitHub. هؤلاء مزودون تقنيون. لا توجد أي خدمة دفع متصلة: يتم الاتفاق على الدفع مباشرة بين المشتري والبائع.'] },
            { title: '7. حقوقك', body: ['يمكنك الوصول إلى بياناتك أو تصحيحها أو تصديرها أو طلب حذفها عبر support@souq.dz. نرد خلال 30 يومًا. يمكنك أيضًا اللجوء إلى السلطة الوطنية لحماية المعطيات الشخصية.'] },
            { title: '8. الأمان', body: ['تجزئة كلمات المرور بـ PBKDF2-SHA256 (210,000 دورة)، رموز جلسات عشوائية مجزأة، تحقق من الأدوار على الخادم، تحقق منهجي من المدخلات، حماية CSRF للطلبات المعتمدة على الكوكيز، تحديد المعدل، وسجلات تدقيق للمشرفين.'] },
          ],
        }
      : {
          fr: [
            { title: '1. Objet', body: ['Les présentes conditions régissent l’utilisation de SOUQ.COM, place de marché algérienne dédiée aux objets vintage, d’occasion et de seconde main. En créant un compte, vous les acceptez sans réserve.'] },
            { title: '2. Comptes', body: ['Vous devez fournir des informations exactes et être âgé d’au moins 18 ans. Vous êtes responsable de la confidentialité de votre mot de passe. Un compte peut être suspendu en cas de fraude, de harcèlement ou de violation répétée de ces conditions.'] },
            { title: '3. Annonces', body: ['Le vendeur garantit qu’il est propriétaire de l’objet décrit, que les photos et la description sont exactes, et que l’objet est légal à la vente. Chaque annonce indique le prix en dinars algériens, l’état, la catégorie et la localisation. Les annonces expirent automatiquement et peuvent être renouvelées.'] },
            { title: '4. Objets interdits', body: ['Sont interdits : armes, munitions, explosifs, stupéfiants, médicaments, contrefaçons, espèces protégées, documents officiels, données personnelles, contenus illégaux ou incitant à la haine. Les annonces signalées sont examinées et peuvent être retirées sans préavis.'] },
            { title: '5. Commandes et paiement', body: ['SOUQ ne traite aucun paiement. Les commandes servent à formaliser l’accord ; le règlement se fait directement entre acheteur et vendeur (espèces à la remise, virement, BaridiMob ou CIB convenu entre les parties). Aucune commission n’est prélevée sur les transactions.'] },
            { title: '6. Avis et signalements', body: ['Un avis ne peut être déposé qu’après une commande terminée. Les faux avis, les avis contre rémunération et les signalements abusifs sont interdits et entraînent la suppression du contenu et, si nécessaire, la suspension du compte.'] },
            { title: '7. Responsabilité', body: ['SOUQ fournit un service d’intermédiation technique. La qualité, la conformité et la livraison de l’objet relèvent de la responsabilité du vendeur. Nous mettons à disposition la messagerie, les signalements et l’historique des commandes pour faciliter la résolution amiable des litiges.'] },
            { title: '8. Propriété intellectuelle et droit applicable', body: ['Les marques, textes et éléments graphiques de SOUQ.COM sont protégés. Les photos publiées restent la propriété de leurs auteurs, qui accordent à SOUQ une licence d’affichage sur la plateforme. Ces conditions sont régies par le droit algérien.'] },
          ],
          en: [
            { title: '1. Scope', body: ['These terms govern the use of SOUQ.COM, an Algerian marketplace for vintage, second-hand and pre-owned goods. Creating an account means accepting them in full.'] },
            { title: '2. Accounts', body: ['You must provide accurate information and be at least 18 years old. You are responsible for keeping your password confidential. Accounts may be suspended for fraud, harassment or repeated breaches of these terms.'] },
            { title: '3. Listings', body: ['The seller warrants they own the described item, that photos and description are accurate, and that the item is legal to sell. Every listing states the price in Algerian dinars, condition, category and location. Listings expire automatically and can be renewed.'] },
            { title: '4. Prohibited items', body: ['Prohibited: weapons, ammunition, explosives, drugs, medicines, counterfeit goods, protected species, official documents, personal data, illegal content or hate speech. Reported listings are reviewed and may be removed without notice.'] },
            { title: '5. Orders and payment', body: ['SOUQ processes no payments. Orders formalise the agreement; settlement happens directly between buyer and seller (cash on handover, transfer, BaridiMob or CIB as agreed between the parties). No commission is charged on transactions.'] },
            { title: '6. Reviews and reports', body: ['A review can only be posted after a completed order. Fake reviews, paid reviews and abusive reports are prohibited and lead to content removal and, where needed, account suspension.'] },
            { title: '7. Liability', body: ['SOUQ provides a technical intermediation service. The quality, conformity and delivery of the item remain the seller’s responsibility. We provide messaging, reports and order history to help resolve disputes amicably.'] },
            { title: '8. Intellectual property and governing law', body: ['SOUQ.COM trademarks, text and graphic elements are protected. Published photos remain the property of their authors, who grant SOUQ a licence to display them on the platform. These terms are governed by Algerian law.'] },
          ],
          ar: [
            { title: '1. الموضوع', body: ['تنظم هذه الشروط استخدام سوق، وهي منصة جزائرية مخصصة للتحف والمستعمل. بإنشاء حساب فإنك تقبلها دون تحفظ.'] },
            { title: '2. الحسابات', body: ['يجب تقديم معلومات صحيحة وأن يكون عمرك 18 سنة على الأقل. أنت مسؤول عن سرية كلمة المرور. يمكن تعليق الحساب في حالة الاحتيال أو المضايقة أو الخرق المتكرر لهذه الشروط.'] },
            { title: '3. الإعلانات', body: ['يضمن البائع أنه مالك القطعة الموصوفة وأن الصور والوصف صحيحان وأن بيعها قانوني. كل إعلان يحدد السعر بالدينار الجزائري والحالة والفئة والموقع. تنتهي الإعلانات تلقائيًا ويمكن تجديدها.'] },
            { title: '4. الممنوعات', body: ['يُمنع: الأسلحة والذخيرة والمتفجرات والمخدرات والأدوية والمنتجات المقلدة والأنواع المحمية والوثائق الرسمية والبيانات الشخصية والمحتوى غير القانوني أو المحرض على الكراهية. تُراجع الإعلانات المبلغ عنها وقد تُحذف دون إشعار.'] },
            { title: '5. الطلبات والدفع', body: ['سوق لا يعالج أي دفع. الطلبات توثق الاتفاق؛ ويتم الدفع مباشرة بين المشتري والبائع (نقدًا عند التسليم، تحويل، بريدي موب أو CIB حسب اتفاق الطرفين). لا تُفرض أي عمولة على المعاملات.'] },
            { title: '6. التقييمات والبلاغات', body: ['لا يمكن إرسال تقييم إلا بعد طلب مكتمل. التقييمات المزيفة أو المدفوعة والبلاغات الكيدية ممنوعة وتؤدي إلى حذف المحتوى وتعليق الحساب عند الحاجة.'] },
            { title: '7. المسؤولية', body: ['سوق يقدم خدمة وساطة تقنية. تبقى جودة القطعة ومطابقتها وتسليمها مسؤولية البائع. نوفر المراسلة والبلاغات وسجل الطلبات لتسهيل الحل الودي للنزاعات.'] },
            { title: '8. الملكية الفكرية والقانون المطبق', body: ['علامات سوق ونصوصه وعناصره الرسومية محمية. تبقى الصور المنشورة ملكًا لأصحابها الذين يمنحون سوق ترخيص عرضها على المنصة. تخضع هذه الشروط للقانون الجزائري.'] },
          ],
        },
    locale,
  );

  return (
    <div>
      <div className="border-b border-line bg-cream">
        <div className="container-page py-8 md:py-12">
          <Breadcrumbs items={[{ label: t('nav.home'), to: '/' }, { label: kind === 'privacy' ? t('footer.privacy') : t('footer.terms') }]} />
          <div className="flex items-start gap-4">
            <span className="mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-cream">
              {kind === 'privacy' ? <ShieldCheck size={20} /> : <FileText size={20} />}
            </span>
            <div>
              <p className="eyebrow mb-1">{t('footer.legal')}</p>
              <h1 className="h-display text-3xl text-ink sm:text-4xl">{kind === 'privacy' ? t('footer.privacy') : t('footer.terms')}</h1>
              <p className="mt-2 max-w-2xl text-sm text-muted">{kind === 'privacy' ? t('privacy.subtitle') : t('terms.subtitle')}</p>
              <p className="mt-1 text-[11px] text-muted/70">{t('legal.updated')} · 10/12/2026</p>
            </div>
          </div>
        </div>
      </div>

      <div className="container-page py-8">
        <div className="mx-auto max-w-3xl">
          <nav className="mb-6 rounded-2xl border border-line bg-paper p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">{t('legal.toc')}</p>
            <ol className="mt-2 grid gap-1 sm:grid-cols-2">
              {sections.map((section) => (
                <li key={section.title}>
                  <a href={`#${section.title.split('.')[0]}`} className="text-xs text-ink-soft hover:text-clay">{section.title}</a>
                </li>
              ))}
            </ol>
          </nav>
          <div className="prose-souq">
            {sections.map((section) => (
              <section key={section.title} id={section.title.split('.')[0]} className="scroll-mt-32">
                <h2>{section.title}</h2>
                {section.body.map((paragraph) => (
                  <p key={paragraph.slice(0, 40)}>{paragraph}</p>
                ))}
              </section>
            ))}
          </div>
          <div className="mt-8 rounded-2xl border border-line bg-cream p-5 text-sm">
            <p className="font-semibold text-ink">{t('legal.contact')}</p>
            <p className="mt-1 text-muted">
              <a href="mailto:support@souq.dz" className="text-clay hover:underline">support@souq.dz</a> ·{' '}
              <Link to="/contact" className="text-clay hover:underline">{t('nav.contact')}</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return <LegalPage kind="privacy" />;
}

export function TermsPage() {
  return <LegalPage kind="terms" />;
}
