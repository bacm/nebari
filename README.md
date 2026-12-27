# Nebari

Un carnet numérique pour cultiver, former et suivre ses bonsaïs sur le long terme.

La v0.1 est en cours : l'application permet pour l'instant de se connecter, pas encore d'enregistrer des arbres.

## Développer

Il faut Node.js 24.

```sh
npm install
cp .env.example .env            # puis remplir NEBARI_SECRET
npm run account -- moi@exemple.fr
npm run dev                     # http://localhost:5173
```

## Installer avec Docker

1. Créer un fichier `.env` avec `NEBARI_URL` (l'adresse HTTPS publique) et `NEBARI_SECRET`.
2. Lancer `docker compose up -d --build`.
3. Créer le compte : `docker compose exec nebari npm run account -- moi@exemple.fr`. La même commande change le mot de passe.
4. Placer un proxy HTTPS (Caddy, par exemple) devant `127.0.0.1:3000`. Il doit conserver l'en-tête `Host` et transmettre `X-Forwarded-Proto` et `X-Forwarded-For`. Caddy le fait par défaut, nginx doit être configuré.

Toutes les données sont dans le volume `nebari-data`.

## Documentation

- [Vision](docs/vision.md) : à quoi sert Nebari et ses principes
- [Feuille de route](docs/roadmap.md) : ce que chaque version peut livrer
- [Suivi](docs/suivi.md) : où en est le travail
- [Spec v0.1](docs/specs/v0.1.md) : la première version
- [Stack](docs/decisions/0001-stack.md) : les choix techniques et leurs raisons
- [Agents](docs/agents.md) : les agents spécialisés et quand en ajouter
- [Prompt initial](docs/reference/prompt-initial.md) : le texte d'origine complet
