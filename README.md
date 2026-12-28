# Nebari

Un carnet numérique pour cultiver, former et suivre ses bonsaïs sur le long terme.

L'application enregistre les arbres, leur journal, leurs photos et leurs mesures, compare deux photos dans le temps et permet de dessiner l'avenir d'un arbre sur ses photos. L'avancement est dans [docs/suivi.md](docs/suivi.md).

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
- [Spec v0.2](docs/specs/v0.2.md) : comparaison de photos et mesures
- [Spec v0.3](docs/specs/v0.3.md) : dessin de l'avenir d'un arbre
- [Stack](docs/decisions/0001-stack.md) : les choix techniques et leurs raisons
- [Agents](docs/agents.md) : les agents spécialisés et quand en ajouter
- [Prompt initial](docs/reference/prompt-initial.md) : le texte d'origine complet
