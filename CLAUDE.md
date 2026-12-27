# Nebari

Application web de suivi de bonsaïs, utilisée d'abord sur iPhone. Projet personnel de Bruno.

## Avant de travailler
- Lis `docs/suivi.md` pour savoir où en est le projet, puis la spec de la version en cours dans `docs/specs/`.
- Ne développe que ce qui est dans cette spec. Une idée hors spec va dans `docs/roadmap.md`.
- `docs/reference/prompt-initial.md` est une archive. Ce n'est pas une liste de choses à faire.
- La stack est décrite et validée dans `docs/decisions/0001-stack.md`. Un changement de stack demande l'accord de Bruno.

## Commandes
- `npm run typecheck`, `npm test` (un fichier : `npx vitest run tests/unit/routes.test.ts`)
- `npm run build && npm run test:e2e` : les tests e2e utilisent la version compilée. Projets `iphone` (WebKit) et `desktop` (Chromium).
- `npm run db:generate -- --name <nom>` après un changement de `app/lib/schema.server.ts`. Les migrations s'appliquent au démarrage. Ne modifie jamais une migration déjà fusionnée.

## Pièges
- `server/`, `scripts/` et les fichiers de `app/lib/` qu'ils importent sont exécutés directement par Node : imports relatifs avec extension `.ts`, sans alias `~`.
- Toute nouvelle page va dans le layout protégé de `app/routes.ts`.
- Les textes affichés vont dans `app/locales/fr.json`.

## Vocabulaire
- **Nebari**, avec majuscule, est l'application. **Le nebari**, en minuscule, désigne les racines de surface d'un arbre.
- « Bonsai Craft » est l'ancien nom : ne l'utilise pas.
- Le journal d'un arbre s'appelle « journal », pas « kifu », qui désigne une catégorie de taille de bonsaï.
- Documentation et interface en français, code et identifiants en anglais.

## Règles métier
- Une information horticole affichée dans l'application a une source, un contexte (climat, espèce, stade) et un niveau de certitude.
- Un rappel invite à observer. Il n'affirme jamais qu'un arbre doit être arrosé ou taillé à date fixe.
- La photo originale n'est jamais modifiée. Recadrages et annotations sont stockés à part.
- Une mesure tirée d'une photo est présentée comme une estimation.
- La position GPS d'une photo n'apparaît ni dans un export public ni dans un partage.

## Terminer une tâche
- Lance les tests et montre la commande et son résultat. N'annonce jamais comme fait un test ou une action qui ne l'a pas été.
- Une fonctionnalité passe par `code-reviewer` avant la PR.
- Mets à jour `docs/suivi.md` dans la même PR. Une décision technique durable va dans `docs/decisions/`.
