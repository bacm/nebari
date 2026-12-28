# 0007 — Des conseils écrits et sourcés dans l'application

**Statut :** choix technique de Claude, 28 décembre 2026, pour la [v0.4](../specs/v0.4.md) demandée par Bruno.

## Décision

- **Où :** les règles (espèce, mois, stade, emplacement, niveau, sources) sont dans `app/lib/advice-data.ts`, les textes dans `app/locales/fr.json` sous `advice.tips`. Un test vérifie que les deux correspondent.
- **Pas d'IA pour rédiger un conseil :** le texte serait différent à chaque fois et sans source vérifiable. OpenAI ne sert qu'à proposer l'espèce ([décision 0006](0006-especes-openai.md)).
- **Pas de table en base :** les conseils sont les mêmes pour tous et se relisent dans une PR.

## Ajouter ou changer un conseil

1. Faire vérifier l'information par l'agent `bonsai-domain-expert`, espèce par espèce, jamais pour un genre entier.
2. Ne garder que des pages sur le bonsaï. Un conseil valable pour un arbre de jardin ne l'est pas forcément dans un pot.
3. Choisir le niveau :
   - `established` : au moins deux sites indépendants sont d'accord ;
   - `debated` : ils se contredisent, et le texte donne les deux avis ;
   - `single` : un seul site le dit.
4. Écrire ce que la source dit, rien de plus, avec le signe à observer. Pas de fréquence d'arrosage imposée, pas de produit de traitement.

Un nom qui couvre plusieurs espèces, comme « pin », va dans `vague` : Nebari demande avant de conseiller.
