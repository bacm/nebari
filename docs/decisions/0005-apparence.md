# 0005 : apparence « Le tronc »

**Statut :** choisie par Bruno le 27 décembre 2026, parmi trois directions ([maquettes](https://claude.ai/artifact/6y5YgEeup12KCfZNdwsBoK), privées).

## Choix
- Fond blanc, encre noire et grandes photos. La seule couleur vive est le sceau rouge du logo : les couleurs viennent des arbres.
- Le journal est dessiné comme un arbre : le plus récent en haut, l'acquisition au niveau des racines. Le tronc épaissit avec les cinq premiers événements. L'acquisition n'est pas affichée si un événement visible est plus ancien.
- Le mode sombre suit le réglage du téléphone, avec un tronc clair.
- Une action secondaire peut n'avoir qu'une icône. Son nom reste écrit pour les lecteurs d'écran.

## Police
Hanken Grotesk (licence OFL), avec le paquet `@fontsource-variable/hanken-grotesk`. Les fichiers sont servis par Nebari : aucune requête vers un service extérieur.

## Où changer quoi
Couleurs dans `app/app.css`, boutons et titres dans `app/components/ui.ts`, tronc dans `app/components/event-list.tsx`.
