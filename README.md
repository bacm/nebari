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

## Installer

Le guide [Héberger Nebari sur un VPS](docs/hebergement.md) explique l'installation avec Docker, derrière un Caddy existant ou non, et le déploiement automatique.

Pour utiliser un autre proxy que Caddy, il doit conserver l'en-tête `Host` et transmettre `X-Forwarded-Proto` et `X-Forwarded-For` depuis la même machine ou un réseau privé.

## Documentation

- [Vision](docs/vision.md) : à quoi sert Nebari et ses principes
- [Feuille de route](docs/roadmap.md) : ce que chaque version peut livrer
- [Suivi](docs/suivi.md) : où en est le travail
- [Spec v0.1](docs/specs/v0.1.md) : la première version
- [Stack](docs/decisions/0001-stack.md) : les choix techniques et leurs raisons
- [Agents](docs/agents.md) : les agents spécialisés et quand en ajouter
- [Prompt initial](docs/reference/prompt-initial.md) : le texte d'origine complet
