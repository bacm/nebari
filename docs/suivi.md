# Suivi

Mis à jour dans chaque PR. Ce fichier dit où en est le travail. La [feuille de route](roadmap.md) dit où il va.

**Version en cours :** [v0.4 Les conseils](specs/v0.4.md). La [v0.1 Le carnet](specs/v0.1.md), la [v0.2 L'évolution](specs/v0.2.md) et la [v0.3 Le dessin](specs/v0.3.md) sont fusionnées, à essayer sur un vrai iPhone.

## v0.4

| Étape | Critères | État | PR |
| :- | :- | :- | :- |
| 1. Pot, substrat et conseils | AC-40 à AC-46 | En validation | [14](https://github.com/bacm/nebari/pull/14) |

## v0.3

| Étape | Critères | État | PR |
| :- | :- | :- | :- |
| 1. Dessin | AC-32 à AC-39 | En validation | [13](https://github.com/bacm/nebari/pull/13) |

## v0.2

| Étape | Critères | État | PR |
| :- | :- | :- | :- |
| 1. Photos | AC-22 à AC-25 | En validation | [10](https://github.com/bacm/nebari/pull/10) |
| 2. Mesures | AC-26 à AC-31 | En validation | [10](https://github.com/bacm/nebari/pull/10) |

## v0.1

| Étape | Critères | État | PR |
| :- | :- | :- | :- |
| 0. Cadrage | Vision, feuille de route, spec, stack | Terminé | |
| 1. Socle | AC-01, AC-02 | En validation | [1](https://github.com/bacm/nebari/pull/1) |
| 2. Arbres | AC-03 à AC-08 | En validation | [2](https://github.com/bacm/nebari/pull/2) |
| 3. Journal | AC-09 à AC-13 | En validation | [3](https://github.com/bacm/nebari/pull/3) |
| 4. Photos | AC-14 à AC-17, photos des événements (AC-11) et de la liste (AC-07) | En validation | [5](https://github.com/bacm/nebari/pull/5) |
| 5. Données et mise en service | AC-18, AC-19 | En validation | [6](https://github.com/bacm/nebari/pull/6) |
| 6. Apparence | Direction « Le tronc », choisie par Bruno ([décision](decisions/0005-apparence.md)) | En validation | [7](https://github.com/bacm/nebari/pull/7) |
| 7. Ajout simplifié | AC-20, AC-21 | En validation | [8](https://github.com/bacm/nebari/pull/8), [9](https://github.com/bacm/nebari/pull/9) |

États : À faire, En cours, En validation, Terminé. Une étape est terminée quand ses critères sont vérifiés par des tests ou par un essai noté dans la PR.

## Décisions attendues de Bruno
- Envoyer la fin du prompt, après « Prévoir des sources ». Rien n'est bloqué en attendant.

## À essayer sur un vrai iPhone
Ces essais demandent une installation accessible en HTTPS.
- AC-02 : ajouter Nebari à l'écran d'accueil, l'ouvrir en plein écran, vérifier que la connexion tient après fermeture.
- Étape 2 : créer un arbre, puis vérifier le choix de la date, la virgule dans le prix et la barre « Enregistrer » quand le clavier est ouvert.
- Étape 3 : enregistrer un arrosage, puis un événement antidaté, et vérifier que l'heure proposée est celle du téléphone.
- Étape 4 :
  - Envoyer une photo prise depuis la page et plusieurs de la photothèque. Vérifier leur date, et le format du fichier avec « Télécharger l'original ».
  - Vérifier si une photo prise depuis la page est aussi enregistrée dans la photothèque.
  - Verrouiller l'écran ou changer d'application pendant un envoi, puis réessayer.
- Étape 5 : depuis l'application installée, télécharger l'archive de « Mes données » et l'ouvrir dans Fichiers.
- Étape 6 : vérifier la nouvelle icône sur l'écran d'accueil (retirer puis rajouter Nebari si l'ancienne reste), la lisibilité dehors et le mode sombre.
- Étape 7 :
  - Ajouter un arbre avec « Prendre une photo », un autre avec plusieurs photos de la photothèque, un troisième avec son nom. Vérifier les espèces proposées : les tests remplacent OpenAI par un faux serveur.
  - Vérifier le panneau de la fiche quand le clavier est ouvert.
- v0.2 :
  - Comparer deux vraies photos du même arbre : faire glisser le curseur, puis « Ajuster le cadrage » avec un et deux doigts. Les tests n'utilisent qu'un doigt.
  - Mesurer un arbre : vérifier le clavier numérique, la virgule et la barre « Enregistrer ».
  - Toucher une courbe et vérifier que la valeur affichée suit le doigt.
- v0.4 :
  - Lire les conseils de ses vrais arbres et dire lesquels sont faux, évidents ou inutiles.
  - Remplir le pot et le substrat avec le doigt, clavier numérique compris.
- v0.3 :
  - Dessiner sur une vraie photo : précision du doigt, puis agrandir à deux doigts et dessiner une branche fine. Les tests simulent les deux doigts, sans vrai écran tactile.
  - Commencer un trait au bord gauche de l'écran : l'iPhone ne doit pas revenir à la page précédente.
  - Changer d'application pendant un dessin non enregistré, puis revenir.
  - Vérifier que la page ne bouge pas pendant le tracé, et que les traits se lisent dehors.

## Versions livrées
Aucune pour l'instant.
