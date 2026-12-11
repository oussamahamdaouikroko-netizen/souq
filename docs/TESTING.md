# Tests — SOUQ.COM

## Commandes

```bash
npm test                 # Vitest : API Hono, couche locale, rendu React (jsdom)
npm run test:local-ui    # intégration navigateur simulé : app complète sans serveur
npm run typecheck        # tsc --noEmit
npm run build            # build Vite de production
npm run test:e2e:install # télécharge Chromium (nécessite l'accès CDN)
npm run test:e2e         # Playwright sur le build de production
```

## Résultats réellement exécutés (11 décembre 2026)

| Commande | Résultat |
| --- | --- |
| `npx tsc --noEmit` | ✅ 0 erreur |
| `VITE_BASE=/souq/ npm run build:pages` | ✅ bundle principal ~454 kB (gzip 115 kB), React 166 kB, icônes 43 kB, CSS 78 kB, snapshot local 262 kB |
| `npm test` | ✅ **65 tests / 8 fichiers** |
| `npm run test:local-ui` | ✅ **7 tests** (app complète en mode local, base `/souq/`) |
| `npx vitest run tests/api.*.test.ts` | ✅ 37 tests API |
| `npx vitest run tests/ui.smoke.test.tsx` | ✅ 17 tests de rendu |
| Playwright | ⚠️ spécifications écrites, **non exécutées** : le téléchargement de Chromium est bloqué dans cet environnement (`playwright install` échoue sur le CDN). Aucun navigateur système n'est disponible. |

Durée de la suite Vitest : ~10 s (+ ~4 s pour `test:local-ui`). Les tests API utilisent une base SQLite temporaire créée par test, migrée depuis `migrations/0001_schema.sql`, et les vraies routes Hono (`app.request`) — aucun mock de la couche base. Les tests locaux utilisent `fake-indexeddb` et le vrai snapshot `web/public/demo/local-seed.json`.

### Couverture par fichier

**`tests/api.catalog.test.ts` (9)** — santé + sitemap XML ; catégories et sous-catégories ; création, filtres prix, recherche, tri, pagination ; tri invalide sans erreur ; détail, avis, similaires, 404 ; suppression logique invisible ; newsletter + contact (validation et 201) ; rate limit contact → 429 ; réglages publics sans secret.

**`tests/api.auth.test.ts` (9)** — inscription + hash PBKDF2 + cookie httpOnly ; doublon 409, mot de passe faible 422, CGU manquantes 422 ; mauvais mot de passe 401, login, logout, session invalidée ; CSRF cross-site 403 ; mise à jour profil et changement de mot de passe ; flux mot de passe oublié → reset → ancien jeton refusé ; notifications lues ; suppression de compte + session invalide ; endpoints privés 401.

**`tests/api.social.test.ts` (3)** — favoris idempotents + compteur ; conversation liée à l'annonce, compteur non lu, **isolation d'un tiers 403**, réponse vendeur, message vide 422, contenu HTML stocké mais renvoyé en JSON ; signalement, anti-doublon 409, auto-signalement 400.

**`tests/api.orders.test.ts` (5)** — cycle complet pending → confirmed → shipped → completed, transitions interdites 403, paiement `paid` à la complétion ; annulation et relistage ; avis uniquement après complétion, doublon 409, réponse vendeur unique, acheteur ne peut pas répondre ; achat de sa propre annonce 400, article déjà vendu 409 ; isolation des commandes 403.

**`tests/api.admin.test.ts` (11)** — RBAC 401/403/200 ; liste utilisateurs sans hash ; auto-suspension/auto-rétrogradation 400 ; suspension → sessions révoquées + login 403 ; modération d'annonce (feature, pause, retrait) + notification vendeur ; résolution de signalement + notification ; masquage d'avis + recalcul ; catégories (création, sous-catégorie, suppression bloquée 409, renommage) ; paramètres et exposition publique ; boîte de réception contact (new → read → archived) ; journal d'audit (actions et admin) ; liste des commandes + correction admin → remboursement.

**`tests/web.local-api.test.ts` (9)** — amorçage IndexedDB depuis le snapshot ; catalogue, recherche, catégories, boutiques ; connexion des comptes de démo ; inscription + profil + reconnexion ; création/édition/suppression d'annonce avec upload `FileReader` ; favoris, conversation, commande, transitions vendeur, avis ; modération et réglages admin ; refus réels (401/403/404) sans faux succès.

**`tests/web.local-ui.e2e.tsx` (7)** — rendu de l'application complète avec la couche locale : catalogue sans aucun appel réseau, pages publiques et espace acheteur, connexion démo, inscription persistée après rechargement, panier → commande réelle enregistrée et panier vidé, tous les tableaux de bord vendeur et admin. `vitest.local.config.ts` injecte `VITE_LOCAL_MODE=1`.

**`tests/ui.smoke.test.tsx` (17)** — accueil (héro, catégories), catalogue + état vide, login + comptes de démo, inscription, pages À propos/FAQ/Confidentialité/CGU, 404, redirection des visiteurs anonymes, tableau de bord acheteur, refus d'accès admin pour un acheteur, tableau de bord admin, détail produit, page catégorie, **rendu de toutes les pages acheteur (5), vendeur (7), admin (10) et marketing (6) sans page 404 ni exception**, avec un `fetch` simulé par fixtures.

Ces tests de rendu utilisent jsdom (pas un vrai navigateur) : ils détectent les erreurs de composants, de routes et de contrats de données, pas les problèmes de mise en page.

## Tests manuels exécutés (curl)

Sur le serveur de développement (port 8787) :

```text
GET  /api/health                    200 {"ok":true,...}
GET  /sitemap.xml                   200 XML, URLs produits/catégories/boutiques
POST /api/newsletter                200 {"ok":true}
POST /api/contact                   201 {"ok":true,...}
POST /api/auth/login (admin)        200 cookie + user
GET  /api/admin/contact-messages    200 message reçu via le formulaire
GET  /api/admin/overview            200 totaux (10 utilisateurs, 49 annonces, 5 commandes)
```

## Playwright (spécifications prêtes)

| Fichier | Scénarios |
| --- | --- |
| `tests/e2e/public.spec.ts` | accueil, recherche/filtre/tri, détail produit, catégorie/boutiques/pages statiques, bascule RTL, 404, sitemap + robots.txt |
| `tests/e2e/auth.spec.ts` | connexion démo, mauvais mot de passe, redirection `next`, refus admin pour acheteur, inscription, déconnexion |
| `tests/e2e/buyer.spec.ts` | favori, conversation, commande COD et suivi dans « Mes achats » |
| `tests/e2e/seller-and-admin.spec.ts` | tableau de bord vendeur, publication avec upload réel, commandes/réglages/stats, dashboard admin, résolution de signalement, réglages + audit + inbox |

Configuration : `playwright.config.ts` démarre le build de production sur le port 8788 avec `DB_PATH=data/souq.db`, un seul worker, traces et captures en cas d'échec.

Pour les exécuter sur une machine avec accès réseau aux navigateurs :

```bash
npx playwright install --with-deps chromium
npm run db:seed        # jeu de démonstration attendu par les scénarios
npm run test:e2e
```

## Ce qui n'est pas couvert

- Paiements réels (aucun PSP branché, par choix).
- Envoi d'e-mails.
- Accessibilité automatisée (axe) et tests visuels de régression.
- Charge/performance (k6, Artillery).
- Persistance multi-appareils de la démo Pages : par conception, IndexedDB est local au navigateur.
- Les tests E2E navigateur, faute de navigateur disponible ici.
