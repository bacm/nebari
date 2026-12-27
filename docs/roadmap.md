# Feuille de route

Proposition du 27 décembre 2026. Seule la v0.1 a une spec. L'ordre et le contenu des autres versions seront revus après l'usage réel de la précédente.

Les lettres renvoient aux modules du [prompt initial](reference/prompt-initial.md), qui garde le détail complet.

## Versions

| Version | Ce qu'elle apporte | Livrable |
| :- | :- | :- |
| **v0.1 Le carnet** | Enregistrer ses arbres, ses interventions et ses photos | Application utilisable sur iPhone, export et sauvegarde ([spec](specs/v0.1.md)) |
| **v0.2 L'évolution** | Voir ce qui change dans le temps | Comparaison de photos, mesures et courbes |
| **v0.3 Le plan** | Savoir quoi faire et quand | Tâches, calendrier, rappels, plan de formation |
| **v0.4 Le dessin** | Concevoir l'avenir de l'arbre sur ses photos | Annotations et propositions de design |
| **v0.5 La structure et les espèces** | Suivre les branches et disposer de fiches fiables | Registre des branches, premières fiches sourcées |
| **v1.0 L'ouverture** | Utilisable par d'autres | Anglais, comptes multiples, documentation d'installation |
| **Plus tard** | Idées à étudier séparément | Prototypes avant toute intégration |

## Répartition par module

### A — Collections
- **v0.1 :** fiche, identifiant unique, noms, espèce et cultivar, acquisition, provenance, prix, âge avec incertitude, emplacement, exposition, styles, stades simultanés, recherche, archivage, arbres vendus, offerts ou perdus, nombre d'arbres non limité, ajout par photos ou par nom avec proposition d'espèce ([décision](decisions/0006-especes-openai.md)).
- **v0.2 :** collections personnalisées, tags, filtres, statut sanitaire, années de formation.
- **v0.3 :** objectifs personnalisés, avec le module G.
- **v1.0 :** étiquettes QR code et accès à la fiche par QR code.

### B — Journal
- **v0.1 :** tous les types d'événements, date et heure, description, objectif, photos, modification, antidatage.
- **v0.2 :** technique, produits et matériaux, quantités et unités, résultat observé plus tard, sévérité, tags, distinction entre photos avant et après, interventions groupées sur plusieurs arbres.
- **v0.3 :** prochaine action envisagée, reliée aux tâches.

### C — Photos
- **v0.1 :** galerie, chronologie par année, vues (faces, dessus, nebari, tronc, détail), prise de vue et import, original conservé, miniatures.
- **v0.2 :** classement par saison, comparaison avant/après et côte à côte, superposition avec opacité, alignement manuel, rotation et recadrage non destructifs, repères pour retrouver un angle, suppression d'une photo envoyée par erreur.
- **v0.3 :** rappels photographiques.
- **v1.0 :** compression configurable, gestion des données EXIF, suppression des métadonnées sensibles dans les exports publics.
- **Plus tard :** alignement automatique, timelapses.

### D — Annotation et conception
- **v0.4 :** tout le module. Dessin des branches, du bois mort, du tronc, de la silhouette, des racines, de la cime, de la face et de l'angle. Calques, couleurs, flèches, traits, texte, annuler/rétablir, masquage, versions, propositions multiples et comparées, export, conversion en tâche.

### E — Mesures
- **v0.2 :** toutes les mesures, avec date, unité, méthode, point de référence, incertitude et photo. Courbes de croissance, variation annuelle, rapport hauteur/diamètre, conicité, nebari.
- **v0.5 :** mesures rattachées aux branches du module F, comparaison entre arbres, entre pleine terre et caisse, entre techniques.
- **Plus tard :** mesures estimées à partir d'une photo avec référence d'échelle.

### F — Branches
- **v0.5 :** tout le module. Registre facultatif, rôles, structure simplifiée, branches de sacrifice, ligatures et fil, haubans, rappels d'inspection, lien avec les annotations.

### G — Plan de formation
- **v0.3 :** tout le module. Objectifs, phases, jalons, dépendances, échéances indicatives, conditions préalables et de réussite, réévaluation, historique de stratégie, timeline, avancement selon les résultats, report.

### H — Calendrier et tâches
- **v0.3 :** vues mois, année et agenda, tâches individuelles, groupées et récurrentes, rappels, notifications, historique, report, priorités, dépendances, conditions horticoles, rappels d'observation.
- **Plus tard :** export ou synchronisation iCalendar.

### I — Espèces
- **v0.5 :** base extensible et premières fiches sourcées, avec toutes les informations listées dans le module. *Juniperus*, *Pinus*, *Ficus* et *Rhododendron* sont des genres : choisir des espèces précises.
- **À compléter :** le texte reçu s'arrête à « Prévoir des sources ».

## Sujets transverses
- **v0.1 :** connexion, export ouvert, sauvegarde et restauration, auto-hébergement par Docker, textes séparés du code, accessibilité de base.
- **v1.0 :** anglais, isolation entre utilisateurs, audit de sécurité, supervision, guides d'installation et de contribution, documentation utilisateur, releases automatisées.
- **Plus tard :** fonctionnement hors ligne et synchronisation (a priori non essentiel), visualisation des transformations envisagées, reconstruction 3D.
