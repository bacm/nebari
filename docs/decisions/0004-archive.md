# 0004 — Archive d'export et de restauration

**État :** Acceptée pour la v0.1.
**Date :** 27 décembre 2026

## Décision

- **Un seul format** sert à l'export (AC-18) et à la restauration (AC-19) : un fichier ZIP avec `nebari.json` et les originaux dans `photos/`. Il s'ouvre sans Nebari.
- **`nebari.json`** porte un numéro de version. Son contenu est décrit et vérifié par `app/lib/archive.server.ts`. Toute nouvelle colonne doit y être ajoutée : un test compare toutes les colonnes après restauration.
- **Le téléchargement** se fait au fil de l'eau, sans fichier temporaire. Le ZIP n'est pas compressé : les photos le sont déjà, et sa taille est ainsi connue dès le départ.
- **La restauration** est une commande sur le serveur, réservée à une installation sans arbre. Elle contrôle la somme de chaque photo, refait les miniatures, puis enregistre toutes les données en une fois.
- Le compte, le mot de passe et les sessions ne sont pas dans l'archive.

- **Version 2** depuis Nebari v0.2 : les mesures sont ajoutées. Une archive en version 1 se restaure toujours, sans mesure. Une archive en version 2 demande Nebari v0.2 ou plus récent.
- **Version 3** depuis Nebari v0.3 : les futurs dessinés sont ajoutés. Les versions 1 et 2 se restaurent toujours.

## Options écartées

- **Copier la base et le dossier de photos :** plus simple, mais lisible seulement par une version proche de Nebari.
- **Restaurer depuis l'iPhone :** l'archive peut peser plusieurs gigaoctets et l'opération est rare.
- **Fusionner avec des arbres existants :** il faudrait des règles pour chaque conflit, et ce n'est pas demandé.

## Conséquences

- Il n'y a pas de sauvegarde automatique : elle dépend de Bruno tant qu'aucune destination hors du serveur n'est choisie.
- Bibliothèques ajoutées : `yazl` pour écrire le ZIP, `yauzl` pour le lire.
