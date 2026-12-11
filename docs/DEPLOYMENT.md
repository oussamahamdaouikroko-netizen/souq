# Déploiement — Cloudflare (offre gratuite)

## État actuel

- Le code, `wrangler.toml`, les migrations et le build sont prêts.
- **Le Worker Cloudflare n'a pas été déployé** : cet environnement ne dispose pas d'identifiants Cloudflare (`wrangler login` impossible sans interaction). Aucun identifiant ne doit être demandé ou stocké dans le dépôt.
- GitHub Pages héberge en revanche une **démo locale autonome** (voir plus bas).
- Le domaine `souq.com` n'est **pas** connecté.

## Architecture déployée

Un seul Worker `souq` :

- routes `/api/*` et `/sitemap.xml` → application Hono ;
- tout le reste → assets du build `web/dist` avec fallback SPA (`not_found_handling = "single-page-application"`) ;
- D1 pour la base, R2 pour les images, cron quotidien pour l'expiration des annonces.

Cette approche évite CORS et les cookies tiers : le front et l'API partagent la même origine.

## Prérequis

- Compte Cloudflare gratuit, Node 22+, `npm install` effectué.
- `npx wrangler login` (ouvre le navigateur) ou `CLOUDFLARE_API_TOKEN` avec les droits Workers, D1, R2.
- Le plan gratuit suffit : Workers (100 000 requêtes/jour), D1 (5 Go, 5 M lectures/jour), R2 (10 Go, opérations de classe A/B limitées).

## Étapes

```bash
# 1. Connexion
npx wrangler login

# 2. Base D1
npx wrangler d1 create souq-db
#    → copier database_id dans wrangler.toml (remplacer REPLACE_WITH_YOUR_D1_DATABASE_ID)

# 3. Bucket images
npx wrangler r2 bucket create souq-media

# 4. Migrations distantes
npx wrangler d1 migrations apply souq-db --remote

# 5. Build du frontend
npm run build

# 6. Déploiement
npx wrangler deploy
```

Wrangler affiche l'URL `https://souq.<compte>.workers.dev`.

### Mettre à jour `APP_ORIGIN`

Après le premier déploiement, remplacer la valeur dans `[vars]` :

```toml
APP_ORIGIN = "https://souq.<compte>.workers.dev"
```

puis `npx wrangler deploy`. Cette valeur construit les URLs du `sitemap.xml`.

## Données

- La production démarre **vide** (schéma seul).
- Pour une démo publique, exécuter le seed sur la base distante :

```bash
npm run db:seed        # base locale de démonstration
npm run db:export      # génère data/souq-seed.sql (1100+ INSERT)
npx wrangler d1 execute souq-db --remote --file=./data/souq-seed.sql
```

`data/souq-seed.sql` n'est pas versionné (`.gitignore`). Pour une production réelle, ne pas importer la démo : créer le premier administrateur manuellement après inscription :

```bash
npx wrangler d1 execute souq-db --remote --command \
  "UPDATE users SET role='admin' WHERE email='votre-email@exemple.dz'"
```

(l'utilisateur doit d'abord s'inscrire via `/register`).

## Variables et secrets

Aucun secret applicatif n'est requis : les sessions sont des jetons aléatoires stockés en base (pas de clé de signature). Les liaisons D1/R2 sont configurées dans `wrangler.toml`.

| Variable | Rôle | Valeur |
| --- | --- | --- |
| `ENVIRONMENT` | mode production | `production` |
| `APP_ORIGIN` | URLs absolues du sitemap | URL finale |
| `SESSION_DAYS` | durée de session | `30` |

## Démo locale sur GitHub Pages (sans serveur)

Le dépôt publie une **démo locale complète** sur GitHub Pages via `.github/workflows/pages.yml` :

```text
https://oussamahamdaouikroko-netizen.github.io/souq/
```

GitHub Pages ne sert que des fichiers statiques. Le site embarque donc une couche de données
qui s'exécute **dans le navigateur** :

- `web/public/demo/local-seed.json` — instantané des annonces, boutiques, comptes de démonstration, avis et réglages (généré depuis SQLite) ;
- `web/src/lib/local/db.ts` — IndexedDB (`souq-local`), avec repli en mémoire si IndexedDB est indisponible ;
- `web/src/lib/local/auth.ts` — PBKDF2-SHA-256 (120 000 itérations) + session `localStorage` de 30 jours ;
- `web/src/lib/local/api.ts` — émule les routes de l'API Hono avec les mêmes codes HTTP et les mêmes messages ;
- `web/src/lib/cart.tsx` — panier persistant (`localStorage`), une commande par pièce unique.

Ce qui fonctionne réellement dans la démo Pages : inscription/connexion, édition de profil, favoris,
messagerie, commandes (suivi de statut côté vendeur), avis, publication/modification d'annonces avec
upload d'images (stockées en `data:` URL dans IndexedDB), panier, tableaux de bord vendeur et
administration (modération, catégories, réglages, journaux), réinitialisation de mot de passe locale.

Limites assumées, signalées dans l'interface via la bannière « démo locale » et le pied de page :

- les données restent **dans ce navigateur** : rien n'est partagé entre appareils et vider les données du site efface tout ;
- aucun e-mail n'est envoyé (le lien de réinitialisation est affiché directement) ;
- aucun paiement n'est traité (paiement à la livraison / virement convenu avec le vendeur) ;
- pas de vérification d'identité ni de modération humaine.

Le bouton « Réinitialiser la démo » de la bannière recharge l'instantané d'origine.

### Régénérer l'instantané

```bash
npm run db:migrate && npm run db:seed
npm run local:seed                  # → web/public/demo/local-seed.json
VITE_BASE=/souq/ npm run build:pages
```

Le workflow fait ces étapes à chaque push sur `main` (ou manuellement depuis l'onglet Actions).
`build:pages` copie `index.html` en `404.html` pour le fallback SPA et n'injecte aucune API :
`VITE_LOCAL_MODE=1` force la démo locale en développement, et en production tout build dont la base
n'est pas `/` sans `VITE_API_BASE_URL` bascule automatiquement sur la couche locale.

### Vérifications après déploiement

```bash
curl -I https://oussamahamdaouikroko-netizen.github.io/souq/                     # 200
curl -I https://oussamahamdaouikroko-netizen.github.io/souq/products              # 404 + 404.html (SPA)
curl -s https://oussamahamdaouikroko-netizen.github.io/souq/demo/local-seed.json | head -c 120
```

Pour la version complète multi-utilisateurs, déployer le Worker Cloudflare (section précédente) :
le même build, servi à la racine avec l'API `/api`, utilise alors le backend réel.

## Domaine `souq.com`

**Ne connecter le domaine que si vous en êtes propriétaire et qu'il est délégué à Cloudflare.** Étapes, une fois le domaine ajouté à Cloudflare :

1. `npx wrangler deploy` puis, dans le dashboard : Workers → `souq` → Settings → Domains & Routes → Add custom domain.
2. Ajouter `souq.com` (et éventuellement `www.souq.com`).
3. Cloudflare crée automatiquement les enregistrements DNS nécessaires (le domaine doit utiliser les nameservers Cloudflare).
4. Attendre l'émission du certificat (quelques minutes) et vérifier `https://souq.com/api/health`.
5. Mettre à jour `APP_ORIGIN` et redéployer.
6. Mettre à jour `web/public/robots.txt` (ligne `Sitemap:`) et les balises canonical/OG si nécessaire.

Sans domaine : utiliser l'URL gratuite `https://souq.<compte>.workers.dev`. Ne pas annoncer `souq.com` comme actif tant que DNS + certificat ne sont pas vérifiés.

**Constat vérifié le 10 décembre 2026 :** `souq.com` et `www.souq.com` résolvent vers `63.32.193.212` et `54.73.65.169` (AWS), pas vers GitHub Pages (`185.199.108–111.153`) ni vers un Worker de ce projet. Une requête vers `https://souq.com/` aboutit sur `https://www.amazon.ae/` : le domaine appartient à Amazon (rachat de Souq.com) et redirige vers sa place de marché émiratie. La page blanche observée vient donc de cet hébergement tiers, hors de ce dépôt et hors de notre contrôle ; la seule URL réellement servie par ce projet sur GitHub est `https://oussamahamdaouikroko-netizen.github.io/souq/`.

## Vérifications post-déploiement

```bash
curl https://<url>/api/health                  # {"ok":true}
curl https://<url>/sitemap.xml | head          # XML
curl -I https://<url>/                         # 200 text/html
curl -I https://<url>/product/<slug>           # 200 (fallback SPA)
```

Parcours manuel recommandé : inscription, publication avec photo, achat COD, confirmation vendeur, avis, modération admin.

## Rollback

```bash
npx wrangler deployments list
npx wrangler rollback [deployment-id]
```

Les migrations sont additives ; une suppression de colonne nécessiterait une nouvelle migration explicite.

## Limites de l'offre gratuite

- Workers : 100 000 requêtes/jour, 10 ms CPU/requête (largement suffisant pour ce trafic).
- D1 : 5 Go, 5 M lectures/jour ; les requêtes paginées et indexées limitent la consommation.
- R2 : 10 Go ; les images sont compressées côté client avant upload.
- Cron : 1 déclenchement/jour configuré.
