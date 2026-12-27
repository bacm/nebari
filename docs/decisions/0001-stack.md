# 0001 — Stack technique

**Statut : Acceptée** par Bruno le 27 décembre 2026.

## Besoin

- Utiliser Nebari sur un iPhone, et aussi sur ordinateur.
- Prendre et conserver beaucoup de photos pendant des années.
- Pouvoir héberger l'application soi-même, sans service payant obligatoire.
- Le hors ligne n'est a priori pas essentiel.
- Rester simple à maintenir pour une personne.

## Décision

Une application web unique, ajoutée à l'écran d'accueil de l'iPhone. Un seul langage et un seul serveur à déployer.

| Rôle | Choix | Raison |
| :- | :- | :- |
| Langage | TypeScript sur Node.js 24 LTS | Le même langage pour l'écran et le serveur |
| Application | React avec React Router en mode framework | Écrans et serveur dans un seul projet, sans API séparée à maintenir |
| Base de données | SQLite avec Drizzle | Un seul fichier, facile à sauvegarder et à déplacer |
| Photos | Fichiers sur disque, miniatures avec sharp | Originaux intacts, aucun service externe |
| Comptes | Better Auth | Bibliothèque libre, données conservées chez soi |
| Styles | Tailwind CSS | Interface sur mesure |
| Textes | i18next | Français d'abord, anglais ensuite |
| Tests | Vitest et Playwright (moteur WebKit) | Règles métier et parcours dans un moteur proche de Safari |
| Livraison | Docker Compose, GitHub Actions | Même installation partout, tests à chaque PR |

Les versions exactes seront fixées à la création du projet.

## Pourquoi une application web

- Depuis iOS 26, [tout site ajouté à l'écran d'accueil s'ouvre par défaut comme une application](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/).
- Les notifications sont possibles depuis iOS 16.4 pour une application ajoutée à l'écran d'accueil, [sans compte développeur Apple](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).
- Pas d'App Store, et la même application sert sur ordinateur.

## Pourquoi SQLite

La documentation de SQLite le juge adapté à un site de [moins de 100 000 requêtes par jour](https://www.sqlite.org/whentouse.html) qui n'a ni plusieurs serveurs ni beaucoup d'écritures simultanées. C'est le cas ici. PostgreSQL redeviendrait pertinent si Nebari devenait un service ouvert à beaucoup d'utilisateurs.

## Options écartées

- **Application iOS native :** meilleure intégration à l'iPhone, mais une seconde application serait nécessaire pour l'ordinateur.
- **Next.js :** convient aussi. React Router est préféré pour sa simplicité sur un petit serveur personnel. C'est un jugement, pas une limite de Next.js.
- **API et interface séparées :** deux projets à maintenir, sans bénéfice à cette taille.
- **PostgreSQL et stockage S3 :** deux services de plus à exploiter et à sauvegarder.

## Conséquences et risques

- Le serveur de production est un petit serveur Express (`server/index.ts`). Celui fourni par React Router ignore les en-têtes d'un proxy HTTPS et refuse alors tous les formulaires.
- Sans réseau, l'application ne fonctionne pas. Ajouter le hors ligne plus tard demandera un vrai travail de synchronisation.
- Il faut une adresse HTTPS joignable depuis l'iPhone. Bruno a choisi un VPS le 27 décembre 2026, avec Caddy pour le HTTPS ([guide](../hebergement.md)).
- **Photos iPhone, à tester en premier sur l'appareil :** la version standard de sharp ne traite pas le format HEIC compressé en HEVC. Des utilisateurs signalent aussi qu'une photo prise directement depuis une page web [peut perdre sa date](https://bugs.webkit.org/show_bug.cgi?id=207088). La date doit donc rester modifiable. Solution retenue : [0003](0003-photos.md).
