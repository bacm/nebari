# 0003 — Photos

**État :** Acceptée pour la v0.1, à confirmer par un essai sur un vrai iPhone.
**Date :** 27 décembre 2026

## Contexte

- L'iPhone enregistre ses photos en HEIC, compressées en HEVC. Selon le réglage du sélecteur et la version d'iOS, Safari envoie le HEIC ou un JPEG converti ([WebKit 267277](https://bugs.webkit.org/show_bug.cgi?id=267277)).
- Une photo prise depuis la page web peut arriver sans sa date ([WebKit 207088](https://bugs.webkit.org/show_bug.cgi?id=207088)).
- La version standard de `sharp` lit les informations d'un HEIC, mais pas son image.
- Le réseau est souvent faible près des arbres.

## Décision

- **Original :** le fichier reçu est écrit sur le disque sans modification, dans `photos/originals` du dossier de données. Les écrans utilisent deux copies WebP, de 480 et 1600 pixels au plus, sans métadonnées et donc sans position GPS.
- **HEIC :** décodé par `heic-decode` (libheif compilé en WebAssembly, licence LGPL-3.0, utilisé sans modification) dans un worker, une photo à la fois. Les couleurs Display P3 sont converties en sRGB.
- **Envoi :** une requête par photo, dès qu'elle est choisie. Le téléphone choisit l'identifiant, donc réessayer n'ajoute jamais deux fois la même photo.
- **Date :** celle de la photo, sinon le jour du téléphone avec la mention « Date à vérifier ».
- **Événement :** une photo appartient à un arbre et peut être liée à un seul événement. Elle reste dans la galerie si l'événement est supprimé.
- **Formats acceptés :** HEIC, JPEG, PNG et WebP, jusqu'à 50 Mo. Le RAW est refusé.

## Conséquences

- Mesuré dans l'image Docker : une photo HEIC de 48 mégapixels est traitée en 3,4 secondes avec une limite de 1 Go de mémoire. Le serveur continue de répondre pendant ce temps.
- La copie de la base faite avant chaque mise à jour ne contient pas les photos. Une mise à jour ne les modifie pas.
- L'original garde sa position GPS. L'export (AC-18) devra le signaler.

## Options écartées

- **Demander à l'iPhone de convertir en JPEG :** plus simple, mais l'original ne serait plus conservé.
- **Compiler `sharp` avec HEVC :** une image Docker plus longue à construire et à maintenir.
