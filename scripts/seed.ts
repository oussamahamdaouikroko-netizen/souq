/**
 * Seeds SOUQ.COM with a realistic demo marketplace.
 * Demo accounts (password: Souq!Demo2026):
 *   admin@souq.dz · boutique.casbah@souq.dz · retro.oran@souq.dz · dar.zina@souq.dz
 *   garage.16@souq.dz · maison.belkacem@souq.dz · amina@souq.dz · karim@souq.dz
 *   nadia@souq.dz · yacine@souq.dz
 */
import { DatabaseSync } from 'node:sqlite';
import { readdir, readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { NodeD1 } from '../server/lib/db';
import { hashPassword } from '../server/lib/security';

const now = new Date();
const iso = (d: Date) => d.toISOString();
const daysAgo = (n: number) => iso(new Date(now.getTime() - n * 86_400_000));
const daysAhead = (n: number) => iso(new Date(now.getTime() + n * 86_400_000));
const DEMO_PASSWORD = 'Souq!Demo2026';

type Cat = {
  slug: string;
  en: string;
  fr: string;
  ar: string;
  icon: string;
  image: string;
  subs: [string, string, string, string][];
};

const CATEGORIES: Cat[] = [
  {
    slug: 'electronics', en: 'Electronics', fr: 'Électronique', ar: 'إلكترونيات', icon: 'smartphone', image: '/media/products/p46.webp',
    subs: [
      ['smartphones', 'Smartphones', 'Smartphones', 'هواتف ذكية'],
      ['laptops', 'Laptops', 'Ordinateurs portables', 'حواسيب محمولة'],
      ['computers', 'Computers', 'Ordinateurs', 'حواسيب'],
      ['tablets', 'Tablets', 'Tablettes', 'أجهزة لوحية'],
      ['cameras', 'Cameras', 'Appareils photo', 'كاميرات'],
      ['televisions', 'Televisions', 'Télévisions', 'تلفزيونات'],
      ['gaming-consoles', 'Gaming consoles', 'Consoles de jeu', 'أجهزة ألعاب'],
      ['audio', 'Audio equipment', 'Matériel audio', 'معدات صوتية'],
      ['accessories', 'Accessories', 'Accessoires', 'ملحقات'],
    ],
  },
  {
    slug: 'fashion', en: 'Fashion', fr: 'Mode', ar: 'أزياء', icon: 'shirt', image: '/media/products/p38.webp',
    subs: [
      ['mens-clothing', "Men's clothing", 'Vêtements homme', 'ملابس رجالية'],
      ['womens-clothing', "Women's clothing", 'Vêtements femme', 'ملابس نسائية'],
      ['shoes', 'Shoes', 'Chaussures', 'أحذية'],
      ['bags', 'Bags', 'Sacs', 'حقائب'],
      ['watches', 'Watches', 'Montres', 'ساعات'],
      ['vintage-clothing', 'Vintage clothing', 'Vêtements vintage', 'ملابس عتيقة'],
      ['jewelry', 'Jewelry', 'Bijoux', 'مجوهرات'],
      ['accessories', 'Accessories', 'Accessoires', 'إكسسوارات'],
    ],
  },
  {
    slug: 'home-furniture', en: 'Home & Furniture', fr: 'Maison & Meubles', ar: 'منزل وأثاث', icon: 'armchair', image: '/media/products/p31.webp',
    subs: [
      ['sofas', 'Sofas', 'Canapés', 'أرائك'],
      ['tables', 'Tables', 'Tables', 'طاولات'],
      ['chairs', 'Chairs', 'Chaises', 'كراسي'],
      ['beds', 'Beds', 'Lits', 'أسرّة'],
      ['wardrobes', 'Wardrobes', 'Armoires', 'خزائن'],
      ['kitchen-equipment', 'Kitchen equipment', 'Équipement de cuisine', 'معدات مطبخ'],
      ['lighting', 'Lighting', 'Luminaires', 'إضاءة'],
      ['vintage-furniture', 'Vintage furniture', 'Meubles vintage', 'أثاث عتيق'],
      ['decoration', 'Decoration', 'Décoration', 'ديكور'],
    ],
  },
  {
    slug: 'vehicles', en: 'Vehicles', fr: 'Véhicules', ar: 'مركبات', icon: 'car', image: '/media/products/p20.webp',
    subs: [
      ['cars', 'Cars', 'Voitures', 'سيارات'],
      ['motorcycles', 'Motorcycles', 'Motos', 'دراجات نارية'],
      ['bicycles', 'Bicycles', 'Vélos', 'دراجات هوائية'],
      ['car-accessories', 'Car accessories', 'Accessoires auto', 'ملحقات سيارات'],
      ['spare-parts', 'Spare parts', 'Pièces détachées', 'قطع غيار'],
    ],
  },
  {
    slug: 'antiques', en: 'Antiques & Collectibles', fr: 'Antiquités & Collection', ar: 'تحف ومقتنيات', icon: 'landmark', image: '/media/products/p09.webp',
    subs: [
      ['antique-furniture', 'Antique furniture', 'Meubles anciens', 'أثاث عتيق'],
      ['coins', 'Coins', 'Monnaies', 'عملات'],
      ['stamps', 'Stamps', 'Timbres', 'طوابع'],
      ['vintage-watches', 'Vintage watches', 'Montres anciennes', 'ساعات قديمة'],
      ['collectible-toys', 'Collectible toys', 'Jouets de collection', 'ألعاب للمقتنين'],
      ['historical-objects', 'Historical objects', 'Objets historiques', 'قطع تاريخية'],
      ['rare-items', 'Rare items', 'Pièces rares', 'قطع نادرة'],
    ],
  },
  {
    slug: 'books-media', en: 'Books & Media', fr: 'Livres & Médias', ar: 'كتب ووسائط', icon: 'book-open', image: '/media/products/p12.webp',
    subs: [
      ['books', 'Books', 'Livres', 'كتب'],
      ['comics', 'Comics', 'BD', 'قصص مصورة'],
      ['magazines', 'Magazines', 'Magazines', 'مجلات'],
      ['vinyl-records', 'Vinyl records', 'Vinyles', 'أسطوانات'],
      ['cds', 'CDs', 'CD', 'أقراص CD'],
      ['dvds', 'DVDs', 'DVD', 'أقراص DVD'],
    ],
  },
  {
    slug: 'sports', en: 'Sports & Outdoors', fr: 'Sport & Plein air', ar: 'رياضة', icon: 'dumbbell', image: '/media/products/p74.webp',
    subs: [
      ['fitness-equipment', 'Fitness equipment', 'Équipement de fitness', 'معدات لياقة'],
      ['football', 'Football', 'Football', 'كرة القدم'],
      ['cycling', 'Cycling', 'Cyclisme', 'دراجات'],
      ['camping', 'Camping', 'Camping', 'تخييم'],
      ['outdoor-equipment', 'Outdoor equipment', 'Équipement outdoor', 'معدات خارجية'],
    ],
  },
  {
    slug: 'art-crafts', en: 'Art & Handmade', fr: 'Art & Fait main', ar: 'فنون وأشغال يدوية', icon: 'palette', image: '/media/products/p01.webp',
    subs: [
      ['paintings', 'Paintings', 'Peintures', 'لوحات'],
      ['sculptures', 'Sculptures', 'Sculptures', 'منحوتات'],
      ['handmade-products', 'Handmade products', 'Produits faits main', 'منتجات يدوية'],
      ['photography', 'Photography', 'Photographie', 'تصوير'],
      ['collectible-art', 'Collectible art', 'Art de collection', 'فنون للمقتنين'],
    ],
  },
  {
    slug: 'baby-kids', en: 'Baby & Kids', fr: 'Bébé & Enfants', ar: 'أطفال', icon: 'baby', image: '/media/products/p83.webp',
    subs: [
      ['baby-clothing', 'Baby clothing', 'Vêtements bébé', 'ملابس أطفال'],
      ['toys', 'Toys', 'Jouets', 'ألعاب'],
      ['strollers', 'Strollers', 'Poussettes', 'عربات أطفال'],
      ['furniture', 'Furniture', 'Mobilier', 'أثاث'],
      ['educational-toys', 'Educational toys', 'Jouets éducatifs', 'ألعاب تعليمية'],
    ],
  },
  {
    slug: 'tools', en: 'Tools & Equipment', fr: 'Outils & Équipement', ar: 'أدوات ومعدات', icon: 'wrench', image: '/media/products/p53.webp',
    subs: [
      ['power-tools', 'Power tools', 'Outillage électrique', 'أدوات كهربائية'],
      ['hand-tools', 'Hand tools', 'Outillage à main', 'أدوات يدوية'],
      ['industrial-equipment', 'Industrial equipment', 'Équipement industriel', 'معدات صناعية'],
      ['gardening-tools', 'Gardening tools', 'Outils de jardin', 'أدوات بستنة'],
    ],
  },
  {
    slug: 'instruments', en: 'Musical Instruments', fr: 'Instruments de musique', ar: 'آلات موسيقية', icon: 'guitar', image: '/media/products/p42.webp',
    subs: [
      ['guitars', 'Guitars', 'Guitares', 'قيثارات'],
      ['pianos-keyboards', 'Pianos & keyboards', 'Pianos & claviers', 'بيانو ولوحات مفاتيح'],
      ['percussion', 'Percussion', 'Percussions', 'إيقاع'],
      ['wind-instruments', 'Wind instruments', 'Instruments à vent', 'آلات نفخ'],
      ['studio-equipment', 'Studio equipment', 'Équipement de studio', 'معدات استوديو'],
    ],
  },
  {
    slug: 'kitchen-dining', en: 'Kitchen & Dining', fr: 'Cuisine & Art de la table', ar: 'مطبخ وسفرة', icon: 'utensils', image: '/media/products/p35.webp',
    subs: [
      ['cookware', 'Cookware', 'Batteries de cuisine', 'أواني طبخ'],
      ['tableware', 'Tableware', 'Art de la table', 'أواني سفرة'],
      ['small-appliances', 'Small appliances', 'Petit électroménager', 'أجهزة صغيرة'],
      ['storage', 'Storage', 'Rangement', 'تخزين'],
    ],
  },
];

type Seller = {
  id: string;
  email: string;
  name: string;
  store: string;
  storeSlug: string;
  city: string;
  wilaya: string;
  bio: string;
  phone: string;
  verified: boolean;
  cover: string;
  responseTime: string;
};

const SELLERS: Seller[] = [
  { id: 'usr_seller_casbah', email: 'boutique.casbah@souq.dz', name: 'Yacine Belhadj', store: 'Atelier Casbah', storeSlug: 'atelier-casbah', city: 'Alger Centre', wilaya: 'Alger', bio: 'Chineur depuis 20 ans dans la Casbah. Mobilier scandinave, luminaires en laiton et pièces d’exception restaurées avec soin.', phone: '0551 24 68 90', verified: true, cover: '/media/products/p63.webp', responseTime: '1h' },
  { id: 'usr_seller_oran', email: 'retro.oran@souq.dz', name: 'Sofiane Kaddour', store: 'Rétro Oran', storeSlug: 'retro-oran', city: 'Oran', wilaya: 'Oran', bio: 'Spécialiste des appareils photo argentiques, platines et consoles des années 70-90. Chaque appareil est testé avant expédition.', phone: '0661 33 12 45', verified: true, cover: '/media/products/p46.webp', responseTime: '24h' },
  { id: 'usr_seller_zina', email: 'dar.zina@souq.dz', name: 'Zina Aït Ahmed', store: 'Dar Zina', storeSlug: 'dar-zina', city: 'Constantine', wilaya: 'Constantine', bio: 'Vêtements vintage, bijoux anciens et textiles berbères. Pièces uniques sélectionnées en Kabylie et dans le Constantinois.', phone: '0770 45 88 21', verified: true, cover: '/media/products/p27.webp', responseTime: '24h' },
  { id: 'usr_seller_garage', email: 'garage.16@souq.dz', name: 'Mehdi Larbi', store: 'Garage 16', storeSlug: 'garage-16', city: 'Boufarik', wilaya: 'Blida', bio: 'Passionnés de mécanique ancienne. Voitures de collection, motos et pièces détachées d’origine.', phone: '0555 90 14 02', verified: false, cover: '/media/products/p20.webp', responseTime: '48h' },
  { id: 'usr_seller_belkacem', email: 'maison.belkacem@souq.dz', name: 'Karim Belkacem', store: 'Maison Belkacem', storeSlug: 'maison-belkacem', city: 'Tlemcen', wilaya: 'Tlemcen', bio: 'Livres anciens, instruments de musique et art de la table. Maison familiale ouverte en 1974.', phone: '0540 77 21 33', verified: true, cover: '/media/products/p12.webp', responseTime: '48h' },
];

const BUYERS = [
  { id: 'usr_buyer_amina', email: 'amina@souq.dz', name: 'Amina Cherif', city: 'Alger', wilaya: 'Alger', phone: '0552 11 47 89' },
  { id: 'usr_buyer_karim', email: 'karim@souq.dz', name: 'Karim Ziani', city: 'Oran', wilaya: 'Oran', phone: '0662 78 10 24' },
  { id: 'usr_buyer_nadia', email: 'nadia@souq.dz', name: 'Nadia Mansouri', city: 'Sétif', wilaya: 'Sétif', phone: '0771 34 56 12' },
  { id: 'usr_buyer_yacine', email: 'yacine@souq.dz', name: 'Yacine Boudjema', city: 'Constantine', wilaya: 'Constantine', phone: '0556 90 23 78' },
];

type SeedProduct = {
  slug: string;
  title: string;
  description: string;
  cat: string;
  sub: string;
  seller: string;
  price: number;
  negotiable?: boolean;
  condition: 'new' | 'like_new' | 'excellent' | 'good' | 'acceptable' | 'for_parts';
  brand?: string;
  city: string;
  wilaya: string;
  images: string[];
  featured?: boolean;
  views?: number;
  paused?: boolean;
  sold?: boolean;
};

const PRODUCTS: SeedProduct[] = [
  {
    slug: 'nikon-fm2-argentique', title: 'Nikon FM2 argentique — objectif 50mm f/1.8', cat: 'electronics', sub: 'cameras', seller: 'usr_seller_oran',
    price: 45000, condition: 'excellent', brand: 'Nikon', city: 'Oran', wilaya: 'Oran', images: ['p46', 'p47'], featured: true, views: 412, sold: true,
    description: 'Nikon FM2 entièrement révisé, obturateur titane testé à toutes les vitesses. Vendu avec son Nikkor 50mm f/1.8, bouchon et étui en cuir d’origine. Cuir de rechange neuf installé, cellule précise. Idéal pour débuter en argentique ou compléter une collection.',
  },
  {
    slug: 'canon-ae1-program', title: 'Canon AE-1 Program + objectif 50mm', cat: 'electronics', sub: 'cameras', seller: 'usr_seller_oran',
    price: 38000, negotiable: true, condition: 'good', brand: 'Canon', city: 'Oran', wilaya: 'Oran', images: ['p48', 'p49'], views: 236,
    description: 'Boîtier Canon AE-1 Program en bon état général, quelques traces d’usage sur le capot. Toutes les vitesses fonctionnent, posemètre fiable, mousses refaites. Objectif FD 50mm f/1.8 propre, sans champignon. Pile neuve incluse.',
  },
  {
    slug: 'compaq-armada-1520', title: 'Ordinateur portable Compaq Armada 1520 (1998)', cat: 'electronics', sub: 'laptops', seller: 'usr_seller_oran',
    price: 32000, condition: 'for_parts', brand: 'Compaq', city: 'Oran', wilaya: 'Oran', images: ['p58'], views: 148,
    description: 'Pièce de collection pour amateurs de rétro-informatique. Le portable s’allume mais l’écran reste noir : vendu pour pièces ou restauration. Clavier complet, coque sans fissure, batterie absente. Disque d’origine conservé.',
  },
  {
    slug: 'nokia-3310-collector', title: 'Nokia 3310 collector — boîte d’origine', cat: 'electronics', sub: 'smartphones', seller: 'usr_seller_oran',
    price: 8500, condition: 'like_new', brand: 'Nokia', city: 'Oran', wilaya: 'Oran', images: ['p16'], views: 305,
    description: 'Nokia 3310 gris anthracite en état proche du neuf, écran sans rayure, clavier ferme. Vendu avec sa boîte, chargeur d’origine et notice. Batterie remplacée par une neuve compatible. Parfait pour une collection ou un usage nostalgique.',
  },
  {
    slug: 'console-nes-1985', title: 'Console Nintendo NES 1985 complète', cat: 'electronics', sub: 'gaming-consoles', seller: 'usr_seller_oran',
    price: 42000, condition: 'good', brand: 'Nintendo', city: 'Oran', wilaya: 'Oran', images: ['p70', 'p72'], featured: true, views: 389,
    description: 'Nintendo Entertainment System PAL, testée avec Super Mario Bros. Les deux manettes répondent parfaitement, connecteur 72 broches nettoyé. Alimentation et câble péritel inclus. Quelques jaunissements sur la coque, cohérents avec l’âge.',
  },
  {
    slug: 'platine-vinyle-bois', title: 'Platine vinyle à socle bois — révisée', cat: 'electronics', sub: 'audio', seller: 'usr_seller_oran',
    price: 55000, negotiable: true, condition: 'good', city: 'Oran', wilaya: 'Oran', images: ['p80', 'p78'], views: 267,
    description: 'Platine vintage à entraînement par courroie, socle en bois massif. Courroie et cellule neuves, vitesse 33/45 vérifiée au stroboscope. Capot d’origine avec quelques micro-rayures. Son chaleureux, idéale pour redécouvrir une collection de vinyles.',
  },
  {
    slug: 'radio-vintage-annees-70', title: 'Radio vintage années 70 — bandes AM/FM', cat: 'electronics', sub: 'audio', seller: 'usr_seller_oran',
    price: 12000, condition: 'acceptable', city: 'Oran', wilaya: 'Oran', images: ['p71'], views: 88, paused: true,
    description: 'Radio d’époque entièrement fonctionnelle sur FM, boutons un peu durs. Cadran lumineux, haut-parleur sans grésillement. Belle patine sur le coffret. Annonce en pause : restauration du bouton de volume en cours.',
  },
  {
    slug: 'moniteur-crt-17', title: 'Moniteur CRT 17 pouces — rétro gaming', cat: 'electronics', sub: 'computers', seller: 'usr_seller_oran',
    price: 9000, condition: 'good', city: 'Oran', wilaya: 'Oran', images: ['p56'], views: 112,
    description: 'Moniteur cathodique 17" parfait pour le rétro-gaming ou la bureautique vintage. Image nette, pas de brûlure d’écran, réglages accessibles. VGA et BNC. Poids 16 kg, retrait sur place à Oran recommandé.',
  },
  {
    slug: 'fauteuil-scandinave-teck', title: 'Fauteuil scandinave en teck — années 60', cat: 'home-furniture', sub: 'vintage-furniture', seller: 'usr_seller_casbah',
    price: 85000, negotiable: true, condition: 'excellent', city: 'Alger Centre', wilaya: 'Alger', images: ['p63', 'p65'], featured: true, views: 512, sold: true,
    description: 'Authentique fauteuil danois des années 1960 en teck massif. Structure révisée et rehuilée, garniture d’origine en bon état. Assise confortable, dossier légèrement incliné. Dimensions : 72 × 78 × 84 cm. Pièce unique chinée dans la Casbah.',
  },
  {
    slug: 'table-manger-mi-century', title: 'Table à manger mi-century en noyer', cat: 'home-furniture', sub: 'tables', seller: 'usr_seller_casbah',
    price: 145000, negotiable: true, condition: 'good', city: 'Alger Centre', wilaya: 'Alger', images: ['p31', 'p33'], views: 298,
    description: 'Table à manger extensible en placage de noyer, plateau 160 cm extensible à 210 cm. Piètement fuselé typique des années 60. Quelques marques d’usage discrètes sur le plateau, structure parfaitement stable. Livraison possible sur Alger.',
  },
  {
    slug: 'paire-chaises-bois-vintage', title: 'Paire de chaises en bois tourné', cat: 'home-furniture', sub: 'chairs', seller: 'usr_seller_casbah',
    price: 48000, condition: 'good', city: 'Alger Centre', wilaya: 'Alger', images: ['p64', 'p66'], views: 176,
    description: 'Deux chaises en bois tourné, assises récemment retapissées avec un tissu de lin écru. Assemblage solide, aucun jeu. Hauteur d’assise 46 cm. Vendues par paire uniquement.',
  },
  {
    slug: 'lampe-laiton-art-deco', title: 'Lampe de table Art déco en laiton', cat: 'home-furniture', sub: 'lighting', seller: 'usr_seller_casbah',
    price: 22000, condition: 'excellent', city: 'Alger Centre', wilaya: 'Alger', images: ['p07', 'p04'], views: 203,
    description: 'Lampe Art déco en laiton massif, abat-jour neuf en lin naturel. Électrification refaite aux normes avec fil textile. Hauteur totale 48 cm, base stable et lourde. Patine d’origine conservée, aucun bomberment.',
  },
  {
    slug: 'paire-chandeliers-laiton', title: 'Paire de chandeliers en laiton', cat: 'home-furniture', sub: 'decoration', seller: 'usr_seller_casbah',
    price: 15000, condition: 'good', city: 'Alger Centre', wilaya: 'Alger', images: ['p05', 'p06'], views: 94,
    description: 'Paire de chandeliers en laiton doré, style Louis XVI. Hauteur 32 cm, socles alourdis et stables. Légère patine et micro-rayures d’usage. Compatibles avec bougies standard. Vendus avec leurs binchotons.',
  },
  {
    slug: 'montre-gousset-elgin-1899', title: 'Montre de gousset Elgin 14K — 1899', cat: 'antiques', sub: 'vintage-watches', seller: 'usr_seller_casbah',
    price: 95000, condition: 'excellent', city: 'Alger Centre', wilaya: 'Alger', images: ['p09', 'p08'], featured: true, views: 431,
    description: 'Montre de gousset Elgin à cadran ouvert, mouvement 21 rubis daté de 1899. Boîtier plaqué or 14K, chaîne d’origine. Révisée par horloger en 2025, avance de moins d’une minute par jour. Le cadran présente une patine homogène magnifique.',
  },
  {
    slug: 'montre-gousset-waltham', title: 'Montre de gousset Waltham 1905', cat: 'antiques', sub: 'vintage-watches', seller: 'usr_seller_casbah',
    price: 75000, negotiable: true, condition: 'acceptable', city: 'Alger Centre', wilaya: 'Alger', images: ['p10', 'p11'], views: 187,
    description: 'Waltham à cadran ouvert, boîtier plaqué or, mouvement 15 rubis. Fonctionne mais s’arrête parfois : une révision est conseillée. Verre d’origine avec rayures visibles. Vendue pour collectionneur averti, sans garantie de précision.',
  },
  {
    slug: 'tapis-berbere-laine', title: 'Tapis berbère en laine — 2,4 × 1,7 m', cat: 'home-furniture', sub: 'decoration', seller: 'usr_seller_casbah',
    price: 120000, condition: 'excellent', city: 'Alger Centre', wilaya: 'Alger', images: ['p27', 'p29'], views: 342,
    description: 'Tapis berbère tissé main dans les Aurès, laine pure teintée naturellement. Dimensions 240 × 170 cm, motifs géométriques traditionnels. Très bon état, pas de trou ni de réparation. Nettoyé à sec professionnellement.',
  },
  {
    slug: 'kilim-colore-fait-main', title: 'Kilim coloré fait main — pièce unique', cat: 'home-furniture', sub: 'decoration', seller: 'usr_seller_casbah',
    price: 68000, negotiable: true, condition: 'good', city: 'Alger Centre', wilaya: 'Alger', images: ['p28', 'p30'], views: 219,
    description: 'Kilim tissé main aux couleurs vives, 200 × 140 cm. Quelques usures naturelles sur les bords, aucune déchirure. Idéal pour apporter du caractère à un salon ou un studio. Lavé, prêt à poser.',
  },
  {
    slug: 'livres-anciens-reliure-cuir', title: 'Livres anciens reliés cuir — lot de 5', cat: 'books-media', sub: 'books', seller: 'usr_seller_casbah',
    price: 18000, condition: 'acceptable', city: 'Alger Centre', wilaya: 'Alger', images: ['p12', 'p14'], featured: true, views: 264, sold: true,
    description: 'Lot de cinq ouvrages reliés plein cuir, fin XIXe - début XXe. Textes en français, dos ornés dorés. Reliures solides, quelques rousseurs sur les pages de garde. Un très bel ensemble décoratif et lisible. Vendu en lot.',
  },
  {
    slug: 'peinture-abstraite-terracotta', title: 'Peinture abstraite terracotta — 80 × 60 cm', cat: 'art-crafts', sub: 'paintings', seller: 'usr_seller_casbah',
    price: 55000, condition: 'new', city: 'Alger Centre', wilaya: 'Alger', images: ['p01'], views: 156,
    description: 'Toile abstraite originale peinte à l’acrylique, dominantes terracotta et sable. Format 80 × 60 cm sur châssis en pin. Signée au dos par l’artiste. Livrée sans cadre, prête à accrocher. Pièce unique.',
  },
  {
    slug: 'toile-abstraite-verte', title: 'Toile abstraite verte et beige', cat: 'art-crafts', sub: 'paintings', seller: 'usr_seller_casbah',
    price: 38000, condition: 'new', city: 'Alger Centre', wilaya: 'Alger', images: ['p02'], views: 132,
    description: 'Peinture abstraite contemporaine, textures travaillées au couteau. Palette vert olive et beige. Dimensions 70 × 50 cm, châssis bois. Idéale pour une entrée ou un bureau.',
  },
  {
    slug: 'vase-ceramique-emaillee', title: 'Vase en céramique émaillée — fait main', cat: 'art-crafts', sub: 'handmade-products', seller: 'usr_seller_casbah',
    price: 9500, condition: 'new', city: 'Alger Centre', wilaya: 'Alger', images: ['p23', 'p25'], views: 87,
    description: 'Vase en grès émaillé tourné à la main, émail jaune miel sur fond crème. Hauteur 26 cm, étanche. Chaque pièce étant unique, de légères variations d’émail sont normales. Fabriqué en Algérie.',
  },
  {
    slug: 'lampe-petrole-laiton', title: 'Lampe à pétrole en laiton', cat: 'home-furniture', sub: 'lighting', seller: 'usr_seller_casbah',
    price: 14000, condition: 'good', city: 'Alger Centre', wilaya: 'Alger', images: ['p04'], views: 74,
    description: 'Lampe à pétrole ancienne en laiton, verre d’origine. Réservoir étanche, molette fonctionnelle. Peut être utilisée en décoration ou convertie en lampe électrique. Hauteur 38 cm.',
  },
  {
    slug: 'veste-jean-levis-type-3', title: "Veste en jean Levi's Type III — taille M", cat: 'fashion', sub: 'vintage-clothing', seller: 'usr_seller_zina',
    price: 12500, condition: 'good', brand: "Levi's", city: 'Constantine', wilaya: 'Constantine', images: ['p38', 'p39'], featured: true, views: 388,
    description: 'Veste Levi’s Type III authentique, denim medium wash. Coupe droite, quatre poches, boutons d’origine. Taille M (tour de poitrine 104 cm). Quelques traces d’usure sur les poignets, superbe patine. Lavée et prête à porter.',
  },
  {
    slug: 'veste-jean-levis-1980', title: "Veste en jean Levi's 1980s — taille L", cat: 'fashion', sub: 'vintage-clothing', seller: 'usr_seller_zina',
    price: 15000, negotiable: true, condition: 'acceptable', city: 'Constantine', wilaya: 'Constantine', images: ['p40', 'p41'], views: 241,
    description: 'Veste en denim des années 1980, coupe boxy oversize. Des taches d’usure sur le bas et une petite réparation invisible à l’épaule. Taille L. Pièce idéale pour un look authentique.',
  },
  {
    slug: 'sac-cuir-veritable-cognac', title: 'Sac en cuir véritable — cognac', cat: 'fashion', sub: 'bags', seller: 'usr_seller_zina',
    price: 14000, condition: 'excellent', brand: 'Artisanat', city: 'Constantine', wilaya: 'Constantine', images: ['p59', 'p60'], views: 197,
    description: 'Sac à main en cuir pleine fleur couleur cognac, doublure en toile. Fermeture solide, bandoulière amovible. Dimensions 30 × 24 × 12 cm. Très bon état, cuir nourri récemment.',
  },
  {
    slug: 'sacoche-cuir-artisanale', title: 'Sacoche en cuir artisanal', cat: 'fashion', sub: 'bags', seller: 'usr_seller_zina',
    price: 11000, condition: 'good', city: 'Constantine', wilaya: 'Constantine', images: ['p61', 'p62'], views: 143,
    description: 'Sacoche de facture artisanale en cuir épais, coutures sellier. Deux compartiments et une poche zippée. Légères marques d’usage qui donnent du caractère. Parfait pour ordinateur 13".',
  },
  {
    slug: 'collier-or-9-carats', title: 'Collier pendentif or 9 carats — ancien', cat: 'fashion', sub: 'jewelry', seller: 'usr_seller_zina',
    price: 65000, negotiable: true, condition: 'excellent', city: 'Constantine', wilaya: 'Constantine', images: ['p50', 'p52'], views: 356,
    description: 'Collier ancien en or 9 carats avec pendentif médaillon ciselé. Longueur 45 cm, poids 6,2 g. Poinçon visible. Fermoir sécurisé, chaîne sans réparation. Écrin offert.',
  },
  {
    slug: 'cheval-bascule-bois', title: 'Cheval à bascule en bois — artisanat', cat: 'baby-kids', sub: 'toys', seller: 'usr_seller_zina',
    price: 12000, condition: 'good', city: 'Constantine', wilaya: 'Constantine', images: ['p83'], views: 118,
    description: 'Cheval à bascule en bois massif, peint à la main. Structure solide, aucun éclat. Convient aux enfants de 2 à 6 ans sous surveillance. Hauteur 70 cm, longueur 85 cm.',
  },
  {
    slug: 'jouet-tirer-bois-ancien', title: 'Jouet à tirer ancien en bois', cat: 'baby-kids', sub: 'toys', seller: 'usr_seller_zina',
    price: 7500, condition: 'acceptable', city: 'Constantine', wilaya: 'Constantine', images: ['p82', 'p84'], views: 79,
    description: 'Jouet à tirer en bois des années 60, peinture d’origine avec quelques manques. Roues libres, corde remplacée. Pièce de collection pour décoration de chambre d’enfant.',
  },
  {
    slug: 'mercedes-w123-240d', title: 'Mercedes W123 240D — 1982', cat: 'vehicles', sub: 'cars', seller: 'usr_seller_garage',
    price: 1850000, negotiable: true, condition: 'good', brand: 'Mercedes-Benz', city: 'Boufarik', wilaya: 'Blida', images: ['p20', 'p21'], featured: true, views: 1240,
    description: 'Mercedes 240D de 1982, moteur diesel 4 cylindres, 312 000 km d’origine. Carte grise à jour, contrôle technique passé. Intérieur cuir noir conservé, peinture refaite en 2023. Entretien suivi, pneus neufs. Visible à Blida sur rendez-vous.',
  },
  {
    slug: 'moto-bsa-rocket-gold-star', title: 'Moto BSA Rocket Gold Star — projet', cat: 'vehicles', sub: 'motorcycles', seller: 'usr_seller_garage',
    price: 950000, negotiable: true, condition: 'for_parts', brand: 'BSA', city: 'Boufarik', wilaya: 'Blida', images: ['p67', 'p68'], views: 674,
    description: 'Base complète de BSA Rocket Gold Star à restaurer. Moteur non tournant, cadre sain, réservoir d’origine avec rouille superficielle. Nombreuses pièces détachées incluses. Projet réservé à un amateur éclairé, documents de circulation anciens fournis.',
  },
  {
    slug: 'velo-course-peugeot', title: 'Vélo de course Peugeot — cadre acier', cat: 'vehicles', sub: 'bicycles', seller: 'usr_seller_garage',
    price: 65000, condition: 'good', brand: 'Peugeot', city: 'Boufarik', wilaya: 'Blida', images: ['p75', 'p76'], views: 312,
    description: 'Vélo de course Peugeot des années 80, cadre acier taille 54. Roulements révisés, pneus neufs, transmission nettoyée. Quelques éraflures sur le cadre, pas de rouille perforante. Prêt à rouler.',
  },
  {
    slug: 'pieces-detachees-w123', title: 'Pièces détachées Mercedes W123', cat: 'vehicles', sub: 'spare-parts', seller: 'usr_seller_garage',
    price: 35000, negotiable: true, condition: 'acceptable', brand: 'Mercedes-Benz', city: 'Boufarik', wilaya: 'Blida', images: ['p22'], views: 208,
    description: 'Lot de pièces d’origine W123 : optiques avant, calandre, deux rétroviseurs et un compteur. Toutes pièces testées et fonctionnelles. Idéal pour restauration. Envoi possible via transporteur.',
  },
  {
    slug: 'velo-motobecane-champion', title: 'Vélo Motobecane Le Champion', cat: 'sports', sub: 'cycling', seller: 'usr_seller_garage',
    price: 58000, condition: 'excellent', brand: 'Motobecane', city: 'Boufarik', wilaya: 'Blida', images: ['p74', 'p77'], views: 226,
    description: 'Motobecane Le Champion entièrement restauré : cadre repeint, transmission neuve, selle cuir. Roues dévoilées, freins réglés. Un vrai vélo de collection utilisable au quotidien.',
  },
  {
    slug: 'collection-vinyles-jazz', title: 'Collection vinyles jazz — 24 disques', cat: 'books-media', sub: 'vinyl-records', seller: 'usr_seller_belkacem',
    price: 35000, negotiable: true, condition: 'good', city: 'Tlemcen', wilaya: 'Tlemcen', images: ['p85', 'p87'], featured: true, views: 297,
    description: 'Lot de 24 vinyles jazz des années 50 à 70, dont plusieurs pressages originaux. Disques contrôlés visuellement : quelques rayures fines, lecture testée sur les premiers titres. Pochettes en bon état général. Liste détaillée sur demande.',
  },
  {
    slug: 'lot-vinyles-varietes', title: 'Lot de vinyles variétés françaises', cat: 'books-media', sub: 'vinyl-records', seller: 'usr_seller_belkacem',
    price: 22000, condition: 'acceptable', city: 'Tlemcen', wilaya: 'Tlemcen', images: ['p86', 'p88'], views: 121,
    description: 'Une trentaine de 33 tours de variétés françaises et arabes. Lots non triés, idéal pour chineurs ou décoration. Certaines pochettes présentent des usures. Vendu en lot complet uniquement.',
  },
  {
    slug: 'guitare-epiphone-casino', title: 'Guitare électrique Epiphone Casino', cat: 'instruments', sub: 'guitars', seller: 'usr_seller_belkacem',
    price: 145000, negotiable: true, condition: 'excellent', brand: 'Epiphone', city: 'Tlemcen', wilaya: 'Tlemcen', images: ['p42', 'p44'], featured: true, views: 498,
    description: 'Epiphone Casino Vintage Sunburst, électronique entièrement d’origine. Manche droit, frettes à 80 %, action réglée basse. Quelques marques sur le corps. Vendue avec housse rigide. Un classique du rock, très bon état de jeu.',
  },
  {
    slug: 'guitare-sunburst-vintage', title: 'Guitare électrique sunburst vintage', cat: 'instruments', sub: 'guitars', seller: 'usr_seller_belkacem',
    price: 98000, condition: 'good', brand: 'Vintage', city: 'Tlemcen', wilaya: 'Tlemcen', images: ['p43', 'p45'], views: 214,
    description: 'Guitare de style stratocaster, finition sunburst, micros simple bobinage. Son clair et défini, électronique sans crachement. Manche confortable, frettes en bon état. Idéale pour débuter ou compléter un arsenal.',
  },
  {
    slug: 'ensemble-casseroles-cuivre', title: 'Ensemble de casseroles en cuivre', cat: 'kitchen-dining', sub: 'cookware', seller: 'usr_seller_belkacem',
    price: 42000, condition: 'good', city: 'Tlemcen', wilaya: 'Tlemcen', images: ['p35', 'p36'], views: 188,
    description: 'Trois casseroles en cuivre martelé avec poignées en laiton, étain intérieur sain. Culot épais, chauffe homogène. Quelques marques de cuisson, aucun percage. Poids total 4,1 kg. Entretenues au vinaigre et sel.',
  },
  {
    slug: 'faitout-cuivre-ancien', title: 'Faitout ancien en cuivre', cat: 'kitchen-dining', sub: 'cookware', seller: 'usr_seller_belkacem',
    price: 18000, condition: 'acceptable', city: 'Tlemcen', wilaya: 'Tlemcen', images: ['p37'], views: 96,
    description: 'Grand faitout en cuivre avec couvercle, anse en fonte. Intérieur étamé, quelques zones d’usure à re-étamer si usage quotidien. Superbe objet de décoration pour cuisine rustique.',
  },
  {
    slug: 'collection-outils-anciens', title: 'Collection d’outils anciens', cat: 'tools', sub: 'hand-tools', seller: 'usr_seller_belkacem',
    price: 25000, condition: 'good', city: 'Tlemcen', wilaya: 'Tlemcen', images: ['p53', 'p54'], views: 164,
    description: 'Ensemble de 14 outils anciens : rabots, ciseaux à bois, marteaux et vilebrequin. Manches en bois d’origine, fer forgé. Certains outils sont parfaitement fonctionnels, d’autres destinés à la décoration. Vendu en lot.',
  },
  {
    slug: 'marteaux-rabots-anciens', title: 'Marteaux et rabots de menuisier', cat: 'tools', sub: 'hand-tools', seller: 'usr_seller_belkacem',
    price: 15000, condition: 'acceptable', city: 'Tlemcen', wilaya: 'Tlemcen', images: ['p55'], views: 83,
    description: 'Lot d’outils de menuisier provenant d’un atelier fermé : deux rabots, trois marteaux, un maillet. Aiguisage à prévoir. Patine authentique, manches solides.',
  },
  {
    slug: 'aquarelle-paysage-encadree', title: 'Aquarelle paysage encadrée', cat: 'art-crafts', sub: 'paintings', seller: 'usr_seller_belkacem',
    price: 28000, condition: 'new', city: 'Tlemcen', wilaya: 'Tlemcen', images: ['p03'], views: 104,
    description: 'Aquarelle originale représentant un paysage méditerranéen, signée. Format 40 × 30 cm, encadrement bois blanc et passe-partout. Livrée prête à accrocher.',
  },
  {
    slug: 'lot-livres-anciens-5-volumes', title: 'Lot de 5 livres anciens reliés', cat: 'books-media', sub: 'books', seller: 'usr_seller_belkacem',
    price: 26000, condition: 'acceptable', city: 'Tlemcen', wilaya: 'Tlemcen', images: ['p13', 'p15'], views: 138,
    description: 'Cinq volumes reliés des années 1920-1940, sujets variés : histoire, géographie, littérature. Reliures fatiguées mais complètes, pages sans déchirure majeure. Parfait pour bibliothèque ancienne.',
  },
  {
    slug: 'vase-bleu-artisanal', title: 'Vase bleu artisanal en grès', cat: 'art-crafts', sub: 'handmade-products', seller: 'usr_seller_belkacem',
    price: 8500, condition: 'new', city: 'Tlemcen', wilaya: 'Tlemcen', images: ['p26', 'p24'], views: 76,
    description: 'Vase en grès émaillé bleu profond, tourné et émaillé à la main. Hauteur 22 cm, ouverture resserrée pour bouquets. Pièce unique, légères variations d’émail.',
  },
  {
    slug: 'meuble-hifi-vintage', title: 'Meuble hi-fi vintage en bois', cat: 'electronics', sub: 'audio', seller: 'usr_seller_belkacem',
    price: 24000, condition: 'acceptable', city: 'Tlemcen', wilaya: 'Tlemcen', images: ['p81'], views: 91,
    description: 'Meuble hi-fi en bois des années 70 avec compartiment vinyles et radiotransistor intégré. Électronique non testée, vendu principalement pour le meuble. Belle patine, charnières fonctionnelles.',
  },
  {
    slug: 'console-retro-blanche', title: 'Console de jeu rétro + 2 manettes', cat: 'electronics', sub: 'gaming-consoles', seller: 'usr_seller_belkacem',
    price: 18000, condition: 'good', city: 'Tlemcen', wilaya: 'Tlemcen', images: ['p73'], views: 133,
    description: 'Console rétro blanche testée, deux manettes et câbles inclus. Fonctionnement stable, lecteur propre. Quelques jaunissements sur la coque. Parfaite pour une collection ou des soirées rétro-gaming.',
  },
  {
    slug: 'tapis-berbere-rond', title: 'Tapis berbère rond en laine', cat: 'home-furniture', sub: 'decoration', seller: 'usr_seller_zina',
    price: 72000, negotiable: true, condition: 'excellent', city: 'Constantine', wilaya: 'Constantine', images: ['p30'], views: 152,
    description: 'Tapis rond tissé main, diamètre 180 cm, laine ivoire et brun avec motifs losanges colorés. Très bon état, franges intactes. Idéal sous une table basse ou un fauteuil.',
  },
  {
    slug: 'pendentif-medaille-or', title: 'Pendentif médaille ancien en or', cat: 'fashion', sub: 'jewelry', seller: 'usr_seller_zina',
    price: 42000, condition: 'excellent', city: 'Constantine', wilaya: 'Constantine', images: ['p51', 'p52'], views: 211,
    description: 'Médaillon ancien en or jaune 18 carats, gravure florale. Dimensions 26 mm, poids 3,4 g. Charnière et fermoir en bon état, photo insérable. Chaîne non incluse.',
  },
];

async function main() {
  const dbPath = process.env.DB_PATH ?? join(process.cwd(), 'data', 'souq.db');
  await mkdir(join(process.cwd(), 'data'), { recursive: true });
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const db = new NodeD1(sqlite);

  const existing = await db.prepare(`SELECT COUNT(*) AS total FROM products`).first<{ total: number }>();
  if ((existing?.total ?? 0) > 0 && process.env.FORCE_SEED !== '1') {
    console.log(`Database already contains ${existing?.total} products. Use FORCE_SEED=1 or npm run db:reset to reseed.`);
    return;
  }
  if (process.env.FORCE_SEED === '1') {
    const tables = ['messages', 'conversations', 'order_items', 'orders', 'reviews', 'reports', 'notifications', 'admin_logs', 'favorites', 'product_views', 'product_images', 'products', 'subcategories', 'categories', 'seller_stores', 'user_profiles', 'sessions', 'password_resets', 'users', 'site_settings'];
    for (const table of tables) await db.prepare(`DELETE FROM ${table}`).run();
  }

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const nowIso = now.toISOString();

  /* users */
  const insertUser = async (id: string, email: string, role: 'user' | 'admin', isSeller: boolean, name: string, city: string, wilaya: string, phone: string, bio: string | null, createdAt: string) => {
    await db.prepare(
      `INSERT INTO users (id, email, password_hash, role, is_seller, status, email_verified, created_at, updated_at) VALUES (?,?,?,?,?,'active',1,?,?)`,
    ).bind(id, email, passwordHash, role, isSeller ? 1 : 0, createdAt, createdAt).run();
    await db.prepare(
      `INSERT INTO user_profiles (user_id, full_name, phone, bio, city, wilaya, locale, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)`,
    ).bind(id, name, phone, bio, city, wilaya, 'fr', createdAt, createdAt).run();
  };

  await insertUser('usr_admin', 'admin@souq.dz', 'admin', false, 'Admin SOUQ', 'Alger', 'Alger', '0550 00 00 00', 'Administrateur de la place de marché.', daysAgo(240));

  for (let i = 0; i < SELLERS.length; i++) {
    const s = SELLERS[i];
    const created = daysAgo(200 - i * 20);
    await insertUser(s.id, s.email, 'user', true, s.name, s.city, s.wilaya, s.phone, s.bio, created);
    await db.prepare(
      `INSERT INTO seller_stores (id, user_id, slug, name, description, city, wilaya, phone, email, response_time, is_verified, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).bind(`str_${s.storeSlug.replace(/-/g, '_')}`, s.id, s.storeSlug, s.store, s.bio, s.city, s.wilaya, s.phone, s.email, s.responseTime, s.verified ? 1 : 0, created, created).run();
  }
  for (const b of BUYERS) {
    await insertUser(b.id, b.email, 'user', false, b.name, b.city, b.wilaya, b.phone, null, daysAgo(90));
  }

  /* categories */
  const catId = (slug: string) => `cat_${slug.replace(/-/g, '_')}`;
  const subId = (cat: string, sub: string) => `sub_${cat.replace(/-/g, '_')}_${sub.replace(/-/g, '_')}`;
  for (let i = 0; i < CATEGORIES.length; i++) {
    const cat = CATEGORIES[i];
    await db.prepare(
      `INSERT INTO categories (id, slug, name_en, name_fr, name_ar, icon, image_url, sort_order, is_active, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,1,?,?)`,
    ).bind(catId(cat.slug), cat.slug, cat.en, cat.fr, cat.ar, cat.icon, cat.image, i + 1, nowIso, nowIso).run();
    for (let j = 0; j < cat.subs.length; j++) {
      const [slug, en, fr, ar] = cat.subs[j];
      await db.prepare(
        `INSERT INTO subcategories (id, category_id, slug, name_en, name_fr, name_ar, sort_order, is_active, created_at)
         VALUES (?,?,?,?,?,?,?,1,?)`,
      ).bind(subId(cat.slug, slug), catId(cat.slug), slug, en, fr, ar, j + 1, nowIso).run();
    }
  }

  /* products */
  const productIdBySlug = new Map<string, string>();
  for (let i = 0; i < PRODUCTS.length; i++) {
    const p = PRODUCTS[i];
    const seller = SELLERS.find((s) => s.id === p.seller)!;
    const id = `prd_${p.slug.replace(/[^a-z0-9]+/g, '_').slice(0, 50)}`;
    productIdBySlug.set(p.slug, id);
    const created = daysAgo(40 - (i % 34));
    const status = p.sold ? 'sold' : p.paused ? 'paused' : 'active';
    await db.prepare(
      `INSERT INTO products (id, slug, seller_id, store_id, category_id, subcategory_id, title, description, price_dzd, is_negotiable,
        condition, brand, city, wilaya, contact_preference, status, is_featured, is_demo, view_count, favorite_count,
        published_at, expires_at, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,0,?,?,?,?)`,
    ).bind(
      id, p.slug, seller.id, `str_${seller.storeSlug.replace(/-/g, '_')}`, catId(p.cat), subId(p.cat, p.sub),
      p.title, p.description, p.price, p.negotiable ? 1 : 0, p.condition, p.brand ?? null, p.city, p.wilaya,
      p.condition === 'new' ? 'both' : 'chat', status, p.featured ? 1 : 0, p.views ?? 50,
      created, daysAhead(60), created, created,
    ).run();
    for (let k = 0; k < p.images.length; k++) {
      await db.prepare(
        `INSERT INTO product_images (id, product_id, url, alt, sort_order, created_at) VALUES (?,?,?,?,?,?)`,
      ).bind(`img_${id}_${k}`, id, `/media/products/${p.images[k]}.webp`, p.title, k, created).run();
    }
    // realistic view history for analytics
    const totalViews = p.views ?? 50;
    const samples = Math.min(24, Math.max(6, Math.round(totalViews / 12)));
    for (let v = 0; v < samples; v++) {
      const day = Math.floor(Math.random() * 14);
      await db.prepare(
        `INSERT INTO product_views (id, product_id, viewer_id, viewer_key, created_at) VALUES (?,?,?,?,?)`,
      ).bind(`vw_${id}_${v}`, id, null, `seed_${id}_${v}`, daysAgo(day)).run();
    }
  }

  /* favorites */
  const fav = async (userId: string, slug: string) => {
    const id = productIdBySlug.get(slug)!;
    await db.prepare(`INSERT OR IGNORE INTO favorites (user_id, product_id, created_at) VALUES (?,?,?)`).bind(userId, id, daysAgo(3)).run();
    await db.prepare(`UPDATE products SET favorite_count = (SELECT COUNT(*) FROM favorites WHERE product_id = ?) WHERE id = ?`).bind(id, id).run();
  };
  await fav('usr_buyer_amina', 'fauteuil-scandinave-teck');
  await fav('usr_buyer_amina', 'collier-or-9-carats');
  await fav('usr_buyer_amina', 'collection-vinyles-jazz');
  await fav('usr_buyer_amina', 'nikon-fm2-argentique');
  await fav('usr_buyer_karim', 'mercedes-w123-240d');
  await fav('usr_buyer_karim', 'guitare-epiphone-casino');
  await fav('usr_buyer_nadia', 'tapis-berbere-laine');
  await fav('usr_buyer_nadia', 'peinture-abstraite-terracotta');
  await fav('usr_buyer_yacine', 'veste-jean-levis-type-3');
  await fav('usr_buyer_yacine', 'platine-vinyle-bois');
  await fav('usr_buyer_karim', 'console-nes-1985');

  /* orders */
  const order = async (args: {
    id: string; number: string; buyer: string; slug: string; status: string; payment: string; paymentStatus: string;
    created: string; city: string; name: string; phone: string; address: string;
  }) => {
    const productId = productIdBySlug.get(args.slug)!;
    const product = PRODUCTS.find((p) => p.slug === args.slug)!;
    await db.prepare(
      `INSERT INTO orders (id, order_number, buyer_id, seller_id, status, payment_method, payment_status, subtotal_dzd, shipping_dzd, total_dzd,
        delivery_name, delivery_phone, delivery_address, delivery_city, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,0,?,?,?,?,?,?,?)`,
    ).bind(args.id, args.number, args.buyer, product.seller, args.status, args.payment, args.paymentStatus, product.price, product.price,
      args.name, args.phone, args.address, args.city, args.created, args.created).run();
    await db.prepare(
      `INSERT INTO order_items (id, order_id, product_id, title_snapshot, price_dzd, quantity, image_snapshot) VALUES (?,?,?,?,?,1,?)`,
    ).bind(`oit_${args.id}`, args.id, productId, product.title, product.price, `/media/products/${product.images[0]}.webp`).run();
    return productId;
  };

  await order({ id: 'ord_seed_1', number: 'SQ-202601-A1B2C3', buyer: 'usr_buyer_amina', slug: 'nikon-fm2-argentique', status: 'completed', payment: 'cod', paymentStatus: 'paid', created: daysAgo(21), city: 'Alger', name: 'Amina Cherif', phone: '0552 11 47 89', address: '14 rue Didouche Mourad' });
  await order({ id: 'ord_seed_2', number: 'SQ-202601-D4E5F6', buyer: 'usr_buyer_karim', slug: 'livres-anciens-reliure-cuir', status: 'completed', payment: 'direct', paymentStatus: 'paid', created: daysAgo(32), city: 'Oran', name: 'Karim Ziani', phone: '0662 78 10 24', address: '7 boulevard de la Soummam' });
  await order({ id: 'ord_seed_3', number: 'SQ-202602-G7H8I9', buyer: 'usr_buyer_nadia', slug: 'fauteuil-scandinave-teck', status: 'pending', payment: 'cod', paymentStatus: 'unpaid', created: daysAgo(1), city: 'Sétif', name: 'Nadia Mansouri', phone: '0771 34 56 12', address: '22 cité Tandja' });
  await order({ id: 'ord_seed_4', number: 'SQ-202602-J1K2L3', buyer: 'usr_buyer_yacine', slug: 'veste-jean-levis-type-3', status: 'shipped', payment: 'cod', paymentStatus: 'unpaid', created: daysAgo(4), city: 'Constantine', name: 'Yacine Boudjema', phone: '0556 90 23 78', address: '5 rue Larbi Ben M’hidi' });
  await order({ id: 'ord_seed_5', number: 'SQ-202602-M4N5O6', buyer: 'usr_buyer_amina', slug: 'collection-vinyles-jazz', status: 'cancelled', payment: 'cod', paymentStatus: 'unpaid', created: daysAgo(9), city: 'Alger', name: 'Amina Cherif', phone: '0552 11 47 89', address: '14 rue Didouche Mourad' });

  /* reviews (verified purchases) */
  await db.prepare(
    `INSERT INTO reviews (id, product_id, order_id, buyer_id, seller_id, rating, comment, status, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,'published',?,?)`,
  ).bind('rev_seed_1', productIdBySlug.get('nikon-fm2-argentique')!, 'ord_seed_1', 'usr_buyer_amina', 'usr_seller_oran', 5,
    'Appareil impeccable, exactement comme sur les photos. Sofiane a répondu à toutes mes questions et l’emballage était très soigné. Je recommande vivement.', daysAgo(14), daysAgo(14)).run();
  await db.prepare(
    `INSERT INTO reviews (id, product_id, order_id, buyer_id, seller_id, rating, comment, seller_response, status, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,'published',?,?)`,
  ).bind('rev_seed_2', productIdBySlug.get('livres-anciens-reliure-cuir')!, 'ord_seed_2', 'usr_buyer_karim', 'usr_seller_casbah', 4,
    'Livres conformes à la description, belle patine. Un petit délai de livraison mais le vendeur m’a tenu informé.',
    'Merci Karim, désolé pour le délai — le transporteur a eu du retard. Au plaisir de vous revoir à l’Atelier !', daysAgo(25), daysAgo(23)).run();

  /* store ratings */
  for (const s of SELLERS) {
    const agg = await db.prepare(`SELECT AVG(rating) AS avg, COUNT(*) AS count FROM reviews WHERE seller_id = ? AND status = 'published'`).bind(s.id).first<{ avg: number | null; count: number }>();
    await db.prepare(`UPDATE seller_stores SET rating_avg = ?, rating_count = ? WHERE user_id = ?`)
      .bind(agg?.avg ? Number(Number(agg.avg).toFixed(2)) : 0, agg?.count ?? 0, s.id).run();
  }

  /* conversations */
  await db.prepare(
    `INSERT INTO conversations (id, product_id, buyer_id, seller_id, buyer_unread, seller_unread, last_message_at, created_at)
     VALUES (?,?,?,?,0,1,?,?)`,
  ).bind('cnv_seed_1', productIdBySlug.get('fauteuil-scandinave-teck')!, 'usr_buyer_amina', 'usr_seller_casbah', daysAgo(2), daysAgo(3)).run();
  const msg = (id: string, convo: string, sender: string, body: string, created: string) =>
    db.prepare(`INSERT INTO messages (id, conversation_id, sender_id, body, is_read, created_at) VALUES (?,?,?,?,1,?)`).bind(id, convo, sender, body, created).run();
  await msg('msg_seed_1', 'cnv_seed_1', 'usr_buyer_amina', 'Bonjour, le fauteuil est-il toujours disponible ? Est-ce que la garniture d’origine est en bon état ?', daysAgo(3));
  await msg('msg_seed_2', 'cnv_seed_1', 'usr_seller_casbah', 'Bonjour Amina, oui il est disponible. La garniture est d’origine et en très bon état, le bois a été rehuilé la semaine dernière.', daysAgo(2));
  await msg('msg_seed_3', 'cnv_seed_1', 'usr_buyer_amina', 'Parfait, je viens de passer commande. Possible de récupérer samedi à Alger Centre ?', daysAgo(1));
  await msg('msg_seed_4', 'cnv_seed_1', 'usr_seller_casbah', 'Bien reçu, samedi 10h à l’Atelier rue de la Lyre. Je vous enverrai l’adresse exacte.', daysAgo(1));

  await db.prepare(
    `INSERT INTO conversations (id, product_id, buyer_id, seller_id, buyer_unread, seller_unread, last_message_at, created_at)
     VALUES (?,?,?,?,1,0,?,?)`,
  ).bind('cnv_seed_2', productIdBySlug.get('mercedes-w123-240d')!, 'usr_buyer_karim', 'usr_seller_garage', daysAgo(1), daysAgo(2)).run();
  await msg('msg_seed_5', 'cnv_seed_2', 'usr_buyer_karim', 'Salam, la Mercedes est-elle visible ce week-end ? Le contrôle technique est valable jusqu’à quand ?', daysAgo(2));
  await msg('msg_seed_6', 'cnv_seed_2', 'usr_seller_garage', 'Salam Karim, oui samedi après-midi. Contrôle technique valable jusqu’en septembre. Carte grise à jour.', daysAgo(1));

  /* notifications */
  const notify = (id: string, userId: string, type: string, title: string, body: string, link: string, read: boolean, created: string) =>
    db.prepare(`INSERT INTO notifications (id, user_id, type, title, body, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)`)
      .bind(id, userId, type, title, body, link, read ? 1 : 0, created).run();
  await notify('ntf_seed_1', 'usr_buyer_amina', 'order', 'Commande confirmée', 'Votre commande SQ-202601-A1B2C3 a été confirmée par le vendeur.', '/account/purchases', true, daysAgo(20));
  await notify('ntf_seed_2', 'usr_buyer_amina', 'message', 'Nouveau message', 'Atelier Casbah vous a répondu au sujet du fauteuil scandinave.', '/account/messages', false, daysAgo(1));
  await notify('ntf_seed_3', 'usr_seller_casbah', 'order', 'Nouvelle commande', 'Amina Cherif a commandé « Fauteuil scandinave en teck ».', '/seller/orders', false, daysAgo(1));
  await notify('ntf_seed_4', 'usr_seller_oran', 'review', 'Nouvel avis 5/5', 'Amina Cherif a laissé un avis sur « Nikon FM2 argentique ».', '/seller/reviews', true, daysAgo(14));

  /* reports */
  await db.prepare(
    `INSERT INTO reports (id, reporter_id, product_id, reason, details, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)`,
  ).bind('rpt_seed_1', 'usr_buyer_karim', productIdBySlug.get('nokia-3310-collector')!, 'misleading', 'La mention « boîte d’origine » n’apparaît pas sur les photos. Merci de vérifier.', 'open', daysAgo(2), daysAgo(2)).run();
  await db.prepare(
    `INSERT INTO reports (id, reporter_id, product_id, reason, details, status, resolution_note, resolved_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)`,
  ).bind('rpt_seed_2', 'usr_buyer_nadia', productIdBySlug.get('radio-vintage-annees-70')!, 'wrong_category', 'Annonce en pause, déjà traitée.', 'resolved', 'Annonce mise en pause par le vendeur.', 'usr_admin', daysAgo(6), daysAgo(5)).run();

  /* site settings */
  const settings: [string, unknown][] = [
    ['site_name', 'SOUQ.COM'],
    ['support_email', 'support@souq.dz'],
    ['support_phone', '+213 21 00 00 00'],
    ['currency', 'DZD'],
    ['listing_days', 60],
    ['payment_methods', ['cod', 'direct', 'baridimob', 'cib']],
    ['announcement', 'Livraison et paiement convenus directement avec le vendeur — aucun paiement en ligne n’est traité sur SOUQ pour le moment.'],
  ];
  for (const [key, value] of settings) {
    await db.prepare(`INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES (?,?,?)`).bind(key, JSON.stringify(value), nowIso).run();
  }

  /* admin audit sample */
  await db.prepare(`INSERT INTO admin_logs (id, admin_id, action, entity_type, entity_id, meta, ip, created_at) VALUES (?,?,?,?,?,?,?,?)`)
    .bind('log_seed_1', 'usr_admin', 'seed.import', 'database', null, JSON.stringify({ products: PRODUCTS.length }), '127.0.0.1', nowIso).run();

  const counts = await db.prepare(`SELECT (SELECT COUNT(*) FROM products) AS products, (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM orders) AS orders`).first();
  console.log('✓ Seed complete', counts);
  console.log(`Demo password for every account: ${DEMO_PASSWORD}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
