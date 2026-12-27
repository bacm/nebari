# 0002 — Déploiement automatique

**Statut : Proposée** le 27 décembre 2026, à la demande de Bruno. Acceptée par la fusion de la PR.

## Besoin

- Le VPS fait déjà tourner Caddy et d'autres applications.
- Une fusion sur `main` met l'application à jour.
- Le dépôt est public : ses journaux aussi, et n'importe qui peut proposer une PR.

## Décision

- **Image :** GitHub Actions construit l'image, la teste et la publie sur le registre de GitHub. Le serveur la télécharge, sans rien compiler à côté des autres applications.
- **Accès :** GitHub se connecte en SSH avec une clé que le serveur limite à `scripts/deploy.sh`. Ce script n'accepte qu'un commit de `main`, jamais plus ancien que la version installée.
- **Secrets :** ils sont dans l'environnement GitHub `production`, réservé à la branche `main`. Une PR n'y a pas accès.
- **Proxy :** `compose.yaml` ne contient que Nebari. Deux fichiers facultatifs ajoutent soit le réseau d'un Caddy existant, soit un Caddy fourni.
- **Base :** elle est copiée avant chaque mise à jour, car les migrations s'appliquent au démarrage.

## Options écartées

- **Construire sur le serveur :** aucun registre nécessaire, mais la compilation prend de la mémoire aux autres applications.
- **Exécuteur GitHub installé sur le serveur :** GitHub [le déconseille pour un dépôt public](https://docs.github.com/en/actions/reference/security/secure-use), car une PR pourrait y lancer du code.
- **Watchtower ou équivalent :** pas de clé SSH, mais un service de plus, sans copie de la base ni résultat visible dans GitHub.

## Conséquences

- L'image est publique, comme le code.
- Une version qui ne démarre pas laisse Nebari arrêté jusqu'à une correction. Le retour en arrière n'est pas automatique.
