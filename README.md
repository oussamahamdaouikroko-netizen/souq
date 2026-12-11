# SOUQ.COM — marché de la seconde main en Algérie

Marketplace réelle (pas une maquette) pour objets vintage, d'occasion et de seconde main, pensée pour l'Algérie : **français, arabe (RTL) et anglais**, prix en **DZD**, mobile-first.

- **Frontend** : React 18, Vite 6, React Router 6, Tailwind CSS 4, icônes Lucide
- **Backend** : Hono sur Cloudflare Workers (production) et Node 22 (développement)
- **Base de données** : Cloudflare D1 en production, SQLite `node:sqlite` en local — même SQL, mêmes migrations
- **Stockage images** : Cloudflare R2 en production, disque local en développement
- **Tests** : Vitest (API + rendu React) et Playwright (E2E)
- **Coût** : uniquement les offres gratuites de Cloudflare et GitHub

Aucun Supabase, Firebase, serveur payant ou service simulé. Aucun paiement n'est traité : les commandes formalisent l'accord et le règlement se fait directement entre acheteur et vendeur (COD, remise en main propre, virement, BaridiMob ou CIB convenus entre les parties).

---

## Démarrage local

```bash
npm install
npm run db:migrate      # applique migrations/0001_schema.sql
npm run db:seed         # 49 annonces de démonstration, 10 comptes, 5 commandes
npm run dev:api         # API + build sur http://localhost:8787
npm run dev:web         # Vite sur http://localhost:5173 (proxy /api vers 8787)
```

Un seul port suffit en production locale :

```bash
npm run build
npm start               # http://localhost:8787 — API, SPA, images, sitemap
```

### Comptes de démonstration

| Rôle | E-mail | Mot de passe |
| --- | --- | --- |
| Administrateur | `admin@souq.dz` | `Souq!Demo2026` |
| Vendeur (Atelier Casbah) | `boutique.casbah@souq.dz` | `Souq!Demo2026` |
| Vendeur (Rétro Oran) | `retro.oran@souq.dz` | `Souq!Demo2026` |
| Acheteuse | `amina@souq.dz` | `Souq!Demo2026` |
| Acheteur | `karim@souq.dz` | `Souq!Demo2026` |

Les données de démonstration sont marquées `is_demo` et restent séparées des annonces réelles : le seed ne s'exécute que via `npm run db:seed`.

---

## Pages (44 routes réelles, au-delà des 39 demandées)

**Public (14)** `/` · `/products` · `/search` · `/category/:slug` · `/categories` · `/product/:slug` · `/stores` · `/store/:slug` · `/about` · `/contact` · `/faq` · `/safety` · `/privacy` · `/terms`

**Authentification (4)** `/login` · `/register` · `/forgot-password` · `/reset-password`

**Acheteur (7, authentifié)** `/account` · `/account/profile` · `/account/favorites` · `/account/messages` · `/account/purchases` · `/account/reviews` · `/account/settings`

**Vendeur (9 URLs, compte vendeur)** `/seller` · `/seller/listings` · `/seller/listings/new` · `/seller/listings/:id/edit` · `/seller/orders` · `/seller/messages` · `/seller/reviews` · `/seller/stats` · `/seller/settings`

**Administration (10, rôle admin)** `/admin` · `/admin/users` · `/admin/listings` · `/admin/categories` · `/admin/orders` · `/admin/reviews` · `/admin/reports` · `/admin/messages` · `/admin/settings` · `/admin/logs`

Toute autre URL affiche une vraie page 404. `GET /sitemap.xml` est généré dynamiquement depuis la base.

---

## Fonctionnalités

- **Catalogue hiérarchique** : 12 catégories, sous-catégories, 6 états, marque, localisation, prix négociable, 8 photos + vidéo optionnelle.
- **Recherche & filtres** : mots-clés, catégorie, sous-catégorie, état, wilaya/ville, fourchette de prix, disponibilité, tri (récent, prix, popularité), pagination et URL partageable.
- **Annonces** : création en plusieurs étapes, upload avec compression côté client, brouillon, pause, renouvellement, marquage vendu, suppression logique, expiration automatique (cron).
- **Messagerie interne** : conversation liée à une annonce, compteurs non lus, isolation stricte par participant, notifications.
- **Favoris** : ajout/retrait idempotent, compteur par annonce et tableau de bord.
- **Commandes** : cycle `pending → confirmed → shipped → completed`, annulation/relistage, paiement COD/direct/BaridiMob/CIB (information, pas de traitement), autorisations par rôle, historique acheteur et vendeur.
- **Avis vérifiés** : uniquement après une commande terminée, un avis par commande, réponse publique du vendeur, recalcul de la note boutique.
- **Signalements & modération** : motifs normalisés, anti-doublon, file de modération, résolution documentée, notification du rapporteur, retrait d'annonce avec notification du vendeur.
- **Administration** : utilisateurs (rôles, suspension, accès vendeur), annonces (mise en avant, pause, retrait), catégories et sous-catégories, commandes, avis, signalements, boîte de réception du formulaire de contact, paramètres du site, journal d'audit paginé.
- **i18n / RTL** : dictionnaire complet fr/ar/en, bascule instantanée, `dir="rtl"` pour l'arabe, polices Fraunces/Manrope/Cairo, dates et prix localisés.
- **SEO** : `robots.txt`, `sitemap.xml` dynamique, titres/descriptions par page, Open Graph/Twitter, données structurées JSON-LD sur les annonces, URLs lisibles.
- **Sécurité** : voir [docs/SECURITY.md](docs/SECURITY.md).

---

## Tests

```bash
npm test                # Vitest — API + rendu des routes
npm run test:e2e        # Playwright (nécessite npx playwright install chromium)
npm run typecheck       # TypeScript strict
npm run build           # build de production
```

Résultats réellement exécutés dans cet environnement : **54 tests Vitest passés** (6 fichiers). Voir [docs/TESTING.md](docs/TESTING.md) pour le détail et les limites (navigateur Playwright non téléchargeable ici).

---

## Structure

```
server/            API Hono, adaptateurs D1/SQLite, stockage R2/disque, routes
  lib/             db, sécurité, sessions, garde-fous, validation Zod, rate limit
  routes/          auth, catalog, products, uploads, social, orders, seller, admin
  worker.ts        entrée Cloudflare Worker (API + assets SPA)
migrations/        schéma SQL unique (SQLite & D1)
shared/            catégories, conditions, statuts, wilayas, constantes UI
scripts/           migration et seed
web/src/           React : pages, composants, i18n, client API, design system
tests/             tests Vitest (API + UI) et spécifications Playwright
docs/              architecture, sécurité, déploiement, tests
wrangler.toml      déploiement Cloudflare (Workers + D1 + R2 + assets)
```

---

## Démo en ligne (GitHub Pages)

**Démo : https://oussamahamdaouikroko-netizen.github.io/souq/** — c'est une **démo locale complète** : GitHub Pages ne sert que des fichiers statiques, donc les données (comptes, annonces, favoris, messages, commandes, avis, panier) sont persistées dans **IndexedDB / localStorage de votre navigateur**. Inscription, connexion, publication d'annonce avec photos, messagerie, commandes et administration fonctionnent réellement, mais uniquement dans ce navigateur : aucun e-mail n'est envoyé, aucun paiement n'est traité, et vider les données du site remet la démo à zéro. La bannière en haut du site et [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#démo-locale-sur-github-pages-sans-serveur) détaillent ces limites. Pour un vrai backend multi-utilisateurs, déployer le Worker Cloudflare.

## Déploiement

La procédure complète (Cloudflare gratuit, D1, R2, domaine `souq.com`) est dans [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Le déploiement Cloudflare n'a pas été exécuté dans cet environnement : aucun identifiant Cloudflare n'y est disponible. Le code, la configuration et les migrations sont prêts ; les commandes exactes et les actions manuelles requises y sont documentées.

## Limites connues

- Aucun paiement en ligne : c'est volontaire, `payment_status` suit uniquement les accords entre parties.
- Pas d'envoi d'e-mails : les liens de réinitialisation sont renvoyés dans l'API en développement (`devResetUrl`) et doivent être branchés à un fournisseur (Resend, MailChannels) en production.
- Upload local en développement ; R2 requis en production pour la persistance.
- Les spécifications Playwright sont fournies mais n'ont pas pu être exécutées ici (téléchargement du navigateur bloqué).
