# Architecture — SOUQ.COM

## Vue d'ensemble

```
Navigateur (React SPA, fr/ar/en)
        │  fetch relatives /api/*  (cookies httpOnly, X-Requested-With)
        ▼
Cloudflare Worker  ──►  Hono (server/app.ts)
   │                        ├── routes/auth      sessions, profils, notifications
   │                        ├── routes/catalog   catégories, annonces publiques, boutiques, sitemap, contact
   │                        ├── routes/products  CRUD vendeur, statuts, uploads
   │                        ├── routes/social    favoris, conversations, signalements
   │                        ├── routes/orders    commandes, avis
   │                        ├── routes/seller    tableau de bord, stats, boutique
   │                        └── routes/admin     modération, utilisateurs, réglages, audit
   │
   ├── D1 (SQL)          migrations/0001_schema.sql (23 tables, 29 index)
   └── R2 (images)       clés products/YYYY/MM/uuid.ext
```

Un seul Worker sert l'API **et** les assets du build Vite (`[assets]` dans `wrangler.toml`, fallback SPA). En développement, `server/index.ts` sert la même application Hono avec `node:sqlite` et le stockage disque : le code métier est identique, seule l'implémentation des liaisons change.

### Pourquoi ce choix

- **Un seul déploiement** : pas de CORS, cookies same-origin, pas de projet Pages séparé à proxifier.
- **D1 = SQLite** : les migrations et le SQL sont communs au local et à la production, aucun ORM à traduire.
- **Adaptateurs fins** : `NodeD1` implémente l'interface `D1DatabaseLike` (`prepare/bind/first/all/run/batch`) utilisée par toutes les routes. Le code des routes ne connaît ni Node ni Cloudflare.
- **Stockage abstrait** : `StorageDriver` (`put/get/delete`) avec `LocalStorage` (dev) et `R2Storage` (prod).

## Modèle de données

| Domaine | Tables |
| --- | --- |
| Comptes | `users`, `sessions`, `password_resets`, `user_profiles`, `seller_stores` |
| Catalogue | `categories`, `subcategories`, `products`, `product_images`, `product_views` |
| Social | `favorites`, `conversations`, `messages`, `reports` |
| Transactions | `orders`, `order_items`, `reviews` |
| Plateforme | `notifications`, `admin_logs`, `site_settings`, `rate_limits`, `newsletter_subscribers`, `contact_messages` |

Principes :

- Clés primaires `TEXT` préfixées (`usr_`, `prd_`, `ord_`…), horodatage ISO 8601 UTC.
- **Suppressions logiques** (`deleted_at`) sur les entités métier ; les routes publiques filtrent toujours `deleted_at IS NULL`.
- Contraintes `CHECK` sur les statuts, clés étrangères déclarées, index sur les colonnes de filtre et de tri.
- Les annonces de démonstration portent `is_demo = 1` ; le seed est un script séparé, jamais exécuté au démarrage en production.
- Les snapshots de commande (`title_snapshot`, `price_dzd`, `image_snapshot`) figent le contenu au moment de l'achat.
- Un avis est lié à `order_id` **unique** : la base elle-même empêche deux avis pour une commande.

## Cycle de vie d'une commande

```
pending ──(vendeur confirme)──► confirmed ──(vendeur expédie)──► shipped ──(acheteur ou vendeur)──► completed
   │                                │
   └────────(acheteur/vendeur annule)┴──► cancelled   (l'annonce repasse active)
admin: toute transition, y compris refunded
```

- À la création, l'annonce passe `sold` (pièce unique) ; l'annulation la remet `active`.
- `completed` force `payment_status = paid` ; `refunded` force `refunded`.
- L'acheteur ne peut ni confirmer ni expédier, le vendeur ne peut pas marquer `completed` seul depuis `shipped` (il le peut dans le flux actuel pour éviter les blocages), l'admin peut tout corriger.

## Matrice des rôles

| Action | Anonyme | Acheteur | Vendeur | Admin |
| --- | --- | --- | --- | --- |
| Parcourir, rechercher, voir boutiques | ✅ | ✅ | ✅ | ✅ |
| Favoris, messages, commandes, avis | ❌ | ✅ | ✅ | ✅ |
| Publier/modifier ses annonces | ❌ | ✅ (crée sa boutique au premier envoi) | ✅ | ✅ |
| Voir les commandes reçues | ❌ | ❌ | ✅ | ✅ |
| Statistiques et réglages boutique | ❌ | ❌ | ✅ | ❌ (accès admin séparé) |
| Modération, utilisateurs, réglages site, audit | ❌ | ❌ | ❌ | ✅ |

Contrôles serveur : `requireUser`, `requireAdmin`, `RequireSeller` côté client (UX) **et** vérifications dans chaque handler (autorisation réelle). Exemple : `loadConversation` refuse tout non-participant ; `loadOrder` refuse tout non-acheteur/non-vendeur/non-admin ; l'édition d'annonce vérifie `seller_id`.

## Authentification et sessions

1. `POST /api/auth/register` ou `/login` → mot de passe vérifié avec PBKDF2-SHA256 (210 000 itérations, sel 16 octets).
2. Jeton de session aléatoire 32 octets ; seule son empreinte SHA-256 est stockée dans `sessions`.
3. Cookie `souq_session` : `httpOnly`, `SameSite=Lax`, `Secure` en production, durée 30 jours. Le jeton est aussi accepté en `Authorization: Bearer` (API/tests).
4. Chaque requête `/api/*` recharge l'utilisateur depuis la session (statut, rôle) : une suspension prend effet immédiatement.
5. Déconnexion : `revoked_at` sur la session ; suspension admin : révocation de toutes les sessions de l'utilisateur.
6. Réinitialisation : jeton aléatoire haché en base, expiration 1 h, usage unique.

## API (extraits)

| Méthode | Route | Accès |
| --- | --- | --- |
| GET | `/api/categories`, `/api/categories/:slug` | public |
| GET | `/api/products` (`q, category, subcategory, condition, minPrice, maxPrice, wilaya, city, negotiable, featured, sort, page, limit`) | public |
| GET | `/api/products/:slug`, `/:slug/reviews`, `/:slug/similar` | public |
| GET | `/api/stores`, `/api/stores/:slug`, `/api/marketplace/stats`, `/api/settings/public` | public |
| POST | `/api/newsletter`, `/api/contact` | public, rate-limité |
| POST | `/api/auth/register`, `/login`, `/logout`, `/forgot-password`, `/reset-password` | public |
| GET/PATCH | `/api/auth/me`, `DELETE /api/auth/me`, `POST /api/auth/me/password` | connecté |
| GET/POST | `/api/auth/notifications`, `/api/auth/notifications/read` | connecté |
| POST | `/api/products`, `PATCH/DELETE /api/products/:id`, `/:id/status`, `/:id/renew` | vendeur propriétaire |
| GET | `/api/seller/products`, `/api/seller/overview`, `/stats`, `/reviews`, `/store` | vendeur |
| GET/POST | `/api/favorites`, `/api/conversations`, `/api/conversations/:id/messages` | participants |
| POST/GET | `/api/orders`, `PATCH /api/orders/:id/status`, `/api/reviews` | acheteur/vendeur/admin |
| GET/PATCH | `/api/admin/overview`, `users`, `products`, `categories`, `orders`, `reviews`, `reports`, `contact-messages`, `settings`, `logs` | admin |
| GET | `/sitemap.xml` | public |

Toutes les entrées passent par des schémas Zod (`server/lib/validation.ts`) ; les erreurs renvoient `{ error, details }` en 422.

## Frontend

```
web/src/
  App.tsx              44 routes, gardes (RequireAuth/RequireSeller/RequireAdmin), 404
  main.tsx             providers (i18n → toast → auth → catalog), polices, styles
  components/          Header, Footer, Layout, AccountLayout, AdminLayout, ProductCard,
                       ProductBrowser, Filters, OrderCard, Guards, ui.tsx (design system)
  lib/                 api.ts (client typé, bascule locale), local/{db,auth,api}.ts
                       (IndexedDB, PBKDF2/session, émulation API), cart.tsx, i18n.tsx,
                       translations.ts, auth.tsx, toast.tsx, catalog.tsx, seo.ts,
                       useProducts.ts, image.ts, asset.ts
  components/StaticPreviewBanner.tsx  bannière honnête de la démo locale + reset
  pages/               home, catalogue, catégorie, détail, boutiques, pages statiques,
                       auth, account/*, seller/*, admin/*, LegalPages
```

- **État serveur** : hooks (`useProducts`) + client `api` sans cache global ; les pages rechargent après mutation, ce qui garantit la cohérence.
- **i18n** : dictionnaire typé `TranslationKey` — une clé manquante casse la compilation TypeScript.
- **SEO** : `usePageMeta` met à jour titre, description, OG/Twitter, canonical et JSON-LD par page.
- **Design system** : tokens Tailwind 4 (cream, paper, ink, clay, olive, gold, sand), classes `.btn/.input/.card/.badge/.table-souq/.prose-souq`, polices Fraunces/Manrope/Cairo.
- **Accessibilité** : landmarks, labels sur les champs, `aria-label` sur les boutons icône, focus visible, contrastes vérifiés.

## Tâches planifiées

`server/worker.ts` exporte un handler `scheduled` (cron `0 3 * * *`) : expiration des annonces, purge des sessions expirées et des compteurs de rate limit. En local, ces nettoyages peuvent être lancés manuellement via SQL.

## Décisions assumées

- Pas de paiement en ligne : le schéma prévoit `payment_method` (`cod`, `direct`, `baridimob`, `cib`) et `payment_status`, extensible à un vrai PSP sans migration destructive.
- Pas d'e-mail transactionnel : la démo Pages affiche directement le lien de réinitialisation, et l'API renvoie `devResetUrl` en développement ; en production, brancher un fournisseur d'e-mail reste une action listée dans le rapport final.
- **Démo GitHub Pages = couche locale** : IndexedDB + `localStorage` remplacent l'API, avec les mêmes codes HTTP et messages. Aucune donnée ne quitte le navigateur, aucune écriture n'est simulée en succès sans être réellement persistée.
- Images optimisées côté client (canvas, 1600 px, JPEG q0.82) puis revalidées côté serveur par magic bytes.
