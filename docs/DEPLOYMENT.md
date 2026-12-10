# Déploiement — Cloudflare (offre gratuite)

## État actuel

- Le code, `wrangler.toml`, les migrations et le build sont prêts.
- **Aucun déploiement n'a été effectué** : cet environnement ne dispose pas d'identifiants Cloudflare (`wrangler login` impossible sans interaction). Aucun identifiant ne doit être demandé ou stocké dans le dépôt.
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

## Domaine `souq.com`

**Ne connecter le domaine que si vous en êtes propriétaire et qu'il est délégué à Cloudflare.** Étapes, une fois le domaine ajouté à Cloudflare :

1. `npx wrangler deploy` puis, dans le dashboard : Workers → `souq` → Settings → Domains & Routes → Add custom domain.
2. Ajouter `souq.com` (et éventuellement `www.souq.com`).
3. Cloudflare crée automatiquement les enregistrements DNS nécessaires (le domaine doit utiliser les nameservers Cloudflare).
4. Attendre l'émission du certificat (quelques minutes) et vérifier `https://souq.com/api/health`.
5. Mettre à jour `APP_ORIGIN` et redéployer.
6. Mettre à jour `web/public/robots.txt` (ligne `Sitemap:`) et les balises canonical/OG si nécessaire.

Sans domaine : utiliser l'URL gratuite `https://souq.<compte>.workers.dev`. Ne pas annoncer `souq.com` comme actif tant que DNS + certificat ne sont pas vérifiés.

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
