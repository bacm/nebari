# 0006 — Proposer l'espèce avec OpenAI

**Statut : Acceptée** par Bruno le 27 décembre 2026 (« Ok go pour le redesign et pour l'API »).

## Besoin

Ajouter un arbre demandait de parcourir quinze champs. Une photo ou un nom doit suffire.

## Décision

- **Service :** l'[API d'OpenAI](https://developers.openai.com/api/docs/guides/images-vision), modèle `gpt-6.1-terra`, appelée par le serveur avec `fetch`, sans dépendance de plus.
- **Facultatif :** sans clé, sans réseau ou sans réponse en 30 secondes, l'arbre s'ajoute avec son nom. Nebari ne dépend d'aucun service payant.
- **Ce qui est envoyé :** une copie de 1024 pixels au plus, sans métadonnées et donc sans position GPS, et le nom s'il est saisi. L'original ne quitte jamais le serveur. L'écran d'ajout le dit.
- **Conservation :** `store: false`. OpenAI [n'entraîne pas ses modèles avec ces données par défaut](https://developers.openai.com/api/docs/guides/your-data), mais peut les garder 30 jours, parfois plus, pour surveiller les abus.
- **Ce qui est affiché :** trois espèces au plus, avec la source (« Proposé par OpenAI d'après la photo ») et la certitude (« Probable » ou « Possible »). Seule une espèce probable est choisie d'avance. Rien n'est enregistré avant « Ajouter l'arbre ».
- **Photo en attente :** elle est gardée dans `photos/drafts`, hors de la galerie, jusqu'à l'ajout de l'arbre. Une photo abandonnée est effacée à l'ajout suivant, après un jour.
- **Clé :** un secret GitHub, transmis au serveur par l'entrée de la connexion SSH, jamais dans la ligne de commande ni dans les journaux. Le serveur la garde dans `.env`.

## Conséquences

- Coût estimé à moins d'un centime de dollar par arbre, d'après le [tarif du modèle](https://developers.openai.com/api/docs/models/gpt-6.1-terra).
- Le modèle se trompe parfois d'espèce. Si c'est trop fréquent, changer de modèle ne modifie qu'une ligne de `app/lib/species.server.ts`.
- Les tests utilisent un faux serveur. La vraie API se vérifie à la main après un changement.

## Options écartées

- **Un service spécialisé dans les plantes, comme Plant.id ou Pl@ntNet :** peut-être plus précis, mais ne comprend pas un simple nom. À reconsidérer si les propositions déçoivent.
- **Enregistrer l'espèce sans confirmation :** une erreur passerait pour un fait.
- **Appeler OpenAI depuis le téléphone :** la clé serait visible.
