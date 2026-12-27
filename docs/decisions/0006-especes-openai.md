# 0006 — Proposer l'espèce avec OpenAI

**Statut : Acceptée** par Bruno le 27 décembre 2026 (« Ok go pour le redesign et pour l'API »).

## Besoin

Ajouter un arbre demandait de parcourir quinze champs. Des photos ou un nom doivent suffire. Une première version demandait encore de confirmer l'espèce et le nom avant d'ajouter l'arbre, et n'acceptait qu'une photo : Bruno l'a trouvée trop lourde le jour même.

## Décision

- **Service :** l'[API d'OpenAI](https://developers.openai.com/api/docs/guides/images-vision), modèle `gpt-6.1-terra`, appelée par le serveur avec `fetch`, sans dépendance de plus.
- **Facultatif :** sans clé, sans réseau ou sans réponse en 30 secondes, l'arbre s'ajoute de la même façon. Nebari ne dépend d'aucun service payant.
- **Ce qui est envoyé :** une copie de 1024 pixels au plus des trois dernières photos, sans métadonnées et donc sans position GPS, et le nom s'il existe. L'original ne quitte jamais le serveur. L'écran d'ajout le dit.
- **Conservation :** `store: false`. OpenAI [n'entraîne pas ses modèles avec ces données par défaut](https://developers.openai.com/api/docs/guides/your-data), mais peut les garder 30 jours, parfois plus, pour surveiller les abus.
- **Ce qui est affiché :** trois espèces au plus, avec la source (« Proposé par OpenAI d'après les photos ») et la certitude (« Probable » ou « Possible »). Aucune n'est enregistrée sans que Bruno la touche.
- **L'arbre d'abord :** il est créé dès que les photos sont choisies, et sa page les envoie comme n'importe quelles autres. Il s'appelle « Arbre sans nom » tant qu'il n'a pas de nom, enregistré comme un texte vide.
- **Quand :** la question part seule après un ajout, puis de nouveau si d'autres photos arrivent. Plus tard, il faut toucher « Proposer l'espèce ».
- **Clé :** un secret GitHub, transmis au serveur par l'entrée de la connexion SSH, jamais dans la ligne de commande ni dans les journaux. Le serveur la garde dans `.env`.

## Conséquences

- Coût estimé à environ un centime de dollar par arbre au plus, d'après le [tarif du modèle](https://developers.openai.com/api/docs/models/gpt-6.1-terra).
- Le modèle se trompe parfois d'espèce. Si c'est trop fréquent, changer de modèle ne modifie qu'une ligne de `app/lib/species.server.ts`.
- Les tests utilisent un faux serveur. La vraie API se vérifie à la main après un changement.

## Options écartées

- **Un service spécialisé dans les plantes, comme Plant.id ou Pl@ntNet :** peut-être plus précis, mais ne comprend pas un simple nom. À reconsidérer si les propositions déçoivent.
- **Enregistrer l'espèce sans confirmation :** une erreur passerait pour un fait.
- **Appeler OpenAI depuis le téléphone :** la clé serait visible.
