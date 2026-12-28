# Agents

La session principale planifie, développe et intègre. Elle délègue à un agent quand il faut un regard neuf, une recherche ou des droits limités. Un agent ne voit pas la conversation : on lui indique la spec, les critères et les fichiers concernés.

## Agents en place

| Agent | Tâche précise | Droits |
| :- | :- | :- |
| `bonsai-domain-expert` | Vérifier et sourcer une information horticole | Lecture et recherche web |
| `test-engineer` | Écrire et lancer les tests d'un critère, sans avoir développé la fonctionnalité | Lecture, écriture, commandes |
| `code-reviewer` | Comparer une modification à sa spec | Lecture seule |

## Rôles du prompt initial

On crée un agent quand sa tâche revient souvent et que la session principale la fait mal ou perd du temps. Sinon, une règle ou une procédure suffit.

| Rôle d'origine | Aujourd'hui | Créer l'agent quand |
| :- | :- | :- |
| Product Manager | Bruno décide, la session tient specs et suivi | Non prévu |
| Software Architect | Session principale et `docs/decisions/` | Non prévu |
| Bonsai Domain Expert | `bonsai-domain-expert` | En place |
| UX/UI Designer | Session principale | Le design system existe et doit être contrôlé |
| Backend Engineer | Session principale | Des chantiers serveur et écran avancent en parallèle |
| Frontend Engineer | Session principale | Idem |
| Imaging Engineer | Session principale | L'alignement automatique ou les mesures d'après photo commencent |
| QA & Test Engineer | `test-engineer` | En place |
| Security Engineer | Commande `/security-review` de Claude Code | v1.0, avec plusieurs utilisateurs |
| DevOps Engineer | Session principale | Non prévu |
| Technical Writer | Session principale, dans chaque PR | v1.0, pour les guides publics |
| Code Reviewer | `code-reviewer` | En place |

## Règles automatisées

Ces règles ne dépendent pas d'une consigne écrite :
- tests et vérification des types dans la CI à chaque PR ;
- interdiction de lire `.env` et `data/` dans `.claude/settings.json` ;
- à activer par Bruno sur GitHub : protection de la branche `main`.
