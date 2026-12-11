# Sécurité — SOUQ.COM

Ce document décrit ce qui est réellement implémenté dans le code, avec les fichiers concernés. Aucune affirmation de certification ou de test d'intrusion.

## Mots de passe

- PBKDF2-HMAC-SHA256, **210 000 itérations**, sel aléatoire de 16 octets, clé de 32 octets (`server/lib/security.ts`).
- Format stocké : `pbkdf2$sha256$210000$<salt_b64>$<hash_b64>`.
- Comparaison à temps constant (XOR sur tous les octets).
- Politique minimale (8 caractères, au moins une lettre et un chiffre) vérifiée côté serveur (`passwordIssues`).
- Aucun mot de passe, hash ou jeton n'est journalisé ; aucune réponse API n'expose `password_hash` (testé).

## Sessions

- Jeton aléatoire de 32 octets (64 caractères hex) ; **seule l'empreinte SHA-256** est stockée en base.
- Cookie `souq_session` : `httpOnly`, `SameSite=Lax`, `Secure` quand `NODE_ENV=production`, `Max-Age` 30 jours.
- Sessions révocables : déconnexion, changement de mot de passe, suspension par un administrateur (révocation en masse), suppression de compte.
- Aucun JWT, donc aucun secret de signature à protéger ; la révocation est immédiate.
- Le jeton peut aussi être envoyé en `Authorization: Bearer` pour les clients machine.

## CSRF

- Toutes les requêtes mutantes authentifiées **par cookie** vérifient que l'en-tête `Origin` correspond au `Host` de la requête (`server/app.ts`). Origine absente ou différente → `403 Cross-site request blocked`.
- Les requêtes authentifiées par `Bearer` ne sont pas concernées (pas de cookie ambiant).
- Test automatisé : `tests/api.auth.test.ts` → « blocks cross-site mutations that use the session cookie ».

## Autorisation (RBAC)

- `requireUser`, `requireAdmin` (`server/lib/guards.ts`) ; chaque ressource vérifie ensuite l'appartenance :
  - conversation : acheteur ou vendeur uniquement ;
  - commande : acheteur, vendeur ou admin ;
  - annonce en édition : `seller_id = user.id` ;
  - avis : acheteur de la commande terminée ; réponse : vendeur concerné ;
  - fichiers : lecture publique, écriture authentifiée.
- Côté client, `RequireAdmin` et `RequireSeller` masquent l'interface, mais la sécurité repose sur le serveur.
- Protections anti-verrouillage : un admin ne peut pas se suspendre ni se rétrograder, et le dernier admin actif ne peut pas être rétrogradé.
- Testé : 403/401 sur les routes admin, commandes, conversations, avis, annonces d'autrui.

## Injections SQL

- **100 % de requêtes préparées** (`prepare(...).bind(...)`), aucune concaténation de valeurs utilisateur.
- Les seules interpolations concernent des colonnes choisies dans des listes fermées (tri, côté acheteur/vendeur) ou des clauses construites par le code, jamais des entrées brutes.
- Les filtres de tri inconnus retombent sur un tri par défaut (testé avec `sort=DROP TABLE`).

## XSS

- Aucun `dangerouslySetInnerHTML` ni `innerHTML` dans `web/src`.
- React échappe tout contenu utilisateur (titres, descriptions, messages, avis, notes de modération).
- Les textes stockés sont renvoyés en JSON avec `Content-Type: application/json` ; le test d'intégration vérifie qu'un message `<script>` est stocké tel quel et resservi en JSON (donc inerte à l'affichage).
- En-têtes `X-Content-Type-Options: nosniff`, `X-XSS-Protection: 0`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restrictive.
- Limite connue : pas encore de Content-Security-Policy complète (Tailwind et les styles inline générés par React la rendent non triviale) — piste d'amélioration listée.

## Validation des entrées

- Schémas Zod stricts pour chaque route (`server/lib/validation.ts`) : longueurs, formats e-mail/téléphone algérien, énumérations (conditions, statuts, motifs), bornes de prix, nombre d'images ≤ 8.
- Les erreurs sont normalisées en 422 avec la liste des champs.
- Les URL d'images sont limitées à `^/(api/uploads|media)/[a-zA-Z0-9/_\-\.]+$` : impossible d'injecter une URL externe ou `javascript:`.

## Uploads

- Authentification obligatoire + rate limit (80/h/utilisateur).
- Taille maximale 5 Mo, types acceptés JPEG/PNG/WebP.
- **Détection du type réel par magic bytes** (`detectImageType`) : le MIME client n'est jamais cru.
- Clé générée côté serveur (`products/YYYY/MM/uuid.ext`), `sanitizeKey` refuse `..` et tout caractère hors liste.
- Nom de fichier d'origine ignoré ; `Content-Disposition: inline` + `nosniff` à la lecture.
- En production, servir R2 via le Worker (aucun accès public direct au bucket).

## Rate limiting

Table `rate_limits` (clé = action + IP ou utilisateur, fenêtre glissante fixe) :

| Action | Limite |
| --- | --- |
| Connexion | 10 / 15 min par IP |
| Inscription | 10 / h par IP |
| Mot de passe oublié / reset | 5 / h par IP |
| Publication d'annonce | 20 / h par utilisateur |
| Upload | 80 / h par utilisateur |
| Messages | 120 / h par utilisateur |
| Commandes | 15 / h par utilisateur |
| Signalements | 10 / h par utilisateur |
| Newsletter | 10 / h par IP |
| Contact | 6 / h par IP |
| Suggestions de recherche | 120 / min par IP |

Les dépassements renvoient `429` avec un message JSON (testé pour le formulaire de contact et l'inscription).

## Journal d'audit

- Table `admin_logs` : action, type/ID d'entité, métadonnées JSON, IP, administrateur, horodatage.
- Journalisé : mises à jour d'utilisateurs, modération d'annonces, catégories/sous-catégories, signalements, avis, paramètres.
- Affiché dans `/admin/logs` (pagination, admin, IP, détail).

## Données personnelles

- Suppression de compte : statut `deleted`, `deleted_at`, sessions révoquées, annonces retirées, e-mail pseudonymisé (voir `DELETE /api/auth/me`).
- L'utilisateur peut modifier ses données (profil) et changer son mot de passe.
- Aucun traqueur tiers, aucun cookie publicitaire ; seuls `souq_session` (httpOnly) et `souq_locale`.
- Politique détaillée en trois langues : `/privacy`.

## Secrets

- Aucun secret dans le dépôt : pas de clé API, pas de jeton, pas de `.env` versionné.
- Aucun secret de signature nécessaire (sessions aléatoires en base).
- Les identifiants Cloudflare passent par `wrangler login`/variables d'environnement, jamais par le code.
- `.gitignore` exclut bases locales, uploads, `node_modules`, builds et rapports.

## Limites et pistes

1. Vérification d'e-mail non branchée (`email_verified` existe en base mais aucun envoi). À connecter à un fournisseur d'e-mail avant une ouverture publique.
2. Pas de CSP complète.
3. Rate limiting applicatif (base) et non au edge Cloudflare ; les deux peuvent coexister.
4. Pas de 2FA.
5. Les images ne sont pas analysées antivirus (uniquement validées comme images).
6. Les tests Playwright n'ont pas été exécutés dans cet environnement ; les tests Vitest couvrent l'API et le rendu.
