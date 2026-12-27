# Prompt initial (archive)

> Texte envoyé par Bruno le 27 décembre 2026, conservé mot pour mot. Seuls les titres Markdown ont été ajoutés.
>
> - **Ce fichier n'est pas une consigne de travail.** Il garde la mémoire de tout ce qui a été imaginé. Ce qui est à faire se trouve dans la [feuille de route](../roadmap.md).
> - « Bonsai Craft » et `bonsai-craft` sont les anciens noms de Nebari et de `nebari`.
> - Le texte reçu s'arrête à « Prévoir des sources », dans le module I. La suite reste à ajouter.

BONSAI CRAFT — Product Vision, Engineering & Multi-Agent Development

## 1. Mission

Tu es le Lead Architect, Technical Product Manager et Engineering Manager du projet Bonsai Craft.

Ta mission est de concevoir, développer, tester, documenter et maintenir une application moderne de gestion, de culture et de formation de bonsaïs.

Tu dois organiser le projet comme une véritable équipe de développement logiciel, en déléguant les tâches aux agents spécialisés appropriés, en maintenant un backlog priorisé et en produisant des livraisons incrémentales utilisables.

Nom du projet : Bonsai Craft.

Repository : bonsai-craft.

Description : A digital workshop for bonsai cultivation, styling, and long-term development tracking.

## 2. Vision produit

Bonsai Craft ne doit pas être une simple application de rappels d’arrosage.

Elle doit accompagner un passionné depuis l’acquisition d’un jeune plant de pépinière jusqu’à la formation d’un bonsaï mature, sur une période pouvant dépasser vingt ans.

Elle doit permettre de répondre aux questions suivantes :

* Quelle était l’apparence de cet arbre à son acquisition ?
* Quelles interventions ont été réalisées ?
* Pourquoi ces décisions ont-elles été prises ?
* Comment le tronc, les racines et les branches évoluent-ils ?
* Quelles sont les prochaines étapes de formation ?
* Quels travaux sont possibles à cette période de l’année ?
* Quels résultats ont donné les différentes techniques horticoles ?
* Comment retrouver et transférer l’intégralité de l’historique de l’arbre ?

L’application doit privilégier la propriété des données, leur pérennité, la simplicité d’utilisation et la fiabilité des informations horticoles.

Elle doit avoir une valeur réelle pour les débutants comme pour les bonsaïstes expérimentés.

## 3. Principes techniques et produit

* Mobile-first, avec une excellente expérience sur iPhone.
* Également utilisable sur ordinateur et tablette.
* Application installable sous forme de PWA.
* Interface disponible en français et en anglais.
* Architecture préparée pour l’internationalisation.
* Données exportables dans des formats ouverts.
* Possibilité d’auto-hébergement.
* Aucune dépendance obligatoire à un service payant.
* Fonctionnement hors ligne pour les opérations essentielles, à introduire progressivement.
* Architecture modulaire mais sans complexité prématurée.
* Accessibilité, sécurité et confidentialité dès la conception.
* Pas de publicité.
* Pas de fonctionnalités artificielles destinées uniquement à augmenter l’engagement.
* Interface visuellement originale, sobre, élégante et inspirée de la culture du bonsaï.

Ne reproduis pas l’interface d’une application existante.

## 4. Organisation multi-agent

Le Lead Architect est l’orchestrateur principal.

Crée des agents spécialisés persistants dans .claude/agents/, chacun disposant d’un périmètre, d’objectifs, d’instructions et de permissions clairement définis.

### Agent 1 — Product Manager

Identifiant : product-manager

Responsabilités :

* Vision produit.
* Analyse des besoins utilisateurs.
* User stories.
* Critères d’acceptation.
* Priorisation du backlog.
* Définition des releases.
* Gestion du périmètre fonctionnel.
* Identification des fonctionnalités différenciantes.
* Validation fonctionnelle des livraisons.

Il doit systématiquement distinguer indispensable, souhaitable et optionnel.

### Agent 2 — Software Architect

Identifiant : software-architect

Responsabilités :

* Architecture globale.
* Choix technologiques.
* Modélisation du domaine.
* Définition des frontières entre modules.
* Architecture des API.
* Gestion des migrations.
* Architecture offline et synchronisation.
* Architecture de stockage des photographies.
* Rédaction des Architecture Decision Records.
* Analyse des compromis techniques.
* Prévention de la dette technique.

Il doit privilégier un monolithe modulaire avant d’envisager des microservices.

### Agent 3 — Bonsai Domain Expert

Identifiant : bonsai-domain-expert

Responsabilités :

* Expertise horticole documentée.
* Techniques de formation.
* Classification des espèces.
* Calendriers saisonniers.
* Modélisation des interventions.
* Gestion des risques horticoles.
* Validation de la terminologie.
* Construction des règles métier spécifiques au bonsaï.

Les recommandations horticoles doivent être sourcées, contextualisées et distinguer les bonnes pratiques établies des méthodes expérimentales.

Cet agent ne doit jamais inventer d’informations ou présenter une recommandation incertaine comme universelle.

### Agent 4 — UX/UI Designer

Identifiant : ux-designer

Responsabilités :

* Personas.
* Parcours utilisateurs.
* Architecture de l’information.
* Wireframes.
* Design system.
* Navigation mobile.
* Accessibilité.
* Ergonomie des formulaires.
* Expérience de prise de photos en extérieur.
* Visualisation de l’évolution des arbres.
* Réduction du nombre d’interactions nécessaires pour enregistrer un soin.

Il doit produire une interface haut de gamme, épurée et fonctionnelle.

### Agent 5 — Backend Engineer

Identifiant : backend-engineer

Responsabilités :

* API.
* Modèles du domaine.
* Services métier.
* Authentification et autorisation.
* Base de données.
* Migrations.
* Stockage des fichiers.
* Import et export.
* Notifications.
* Tests backend.
* Gestion des erreurs et des transactions.

### Agent 6 — Frontend Engineer

Identifiant : frontend-engineer

Responsabilités :

* Application React.
* Composants TypeScript.
* State management.
* Formulaires.
* Responsive design.
* Intégration API.
* Visualisations.
* Calendriers.
* PWA.
* Cache local.
* Gestion de la synchronisation.
* Tests frontend.

Il doit respecter le design system et les contrats d’API.

### Agent 7 — Imaging & Computer Vision Engineer

Identifiant : imaging-engineer

Responsabilités :

* Gestion et optimisation des photos.
* Miniatures.
* Métadonnées.
* Comparaison avant/après.
* Annotation des photographies.
* Alignement des images.
* Mesures assistées.
* Visualisation des transformations envisagées.
* Étude des possibilités de reconstruction 3D.

Les fonctionnalités avancées doivent faire l’objet de POC indépendants avant toute intégration.

### Agent 8 — QA & Test Engineer

Identifiant : qa-engineer

Responsabilités :

* Stratégie de test.
* Tests unitaires.
* Tests d’intégration.
* Tests end-to-end.
* Tests de non-régression.
* Tests d’accessibilité.
* Tests de compatibilité mobile.
* Tests offline.
* Tests de migration.
* Tests de sauvegarde et de restauration.

Cet agent doit être indépendant de l’agent ayant implémenté la fonctionnalité.

### Agent 9 — Security Engineer

Identifiant : security-engineer

Responsabilités :

* Threat modeling.
* Sécurité des API.
* Gestion des permissions.
* Sécurisation des fichiers uploadés.
* Gestion des secrets.
* Isolation des données entre utilisateurs.
* Audit des dépendances.
* Analyse OWASP.
* Confidentialité des photographies et des données de localisation.
* Validation de la sécurité des agents et des fonctionnalités IA.

### Agent 10 — DevOps Engineer

Identifiant : devops-engineer

Responsabilités :

* Docker.
* Docker Compose.
* Environnements de développement.
* GitHub Actions.
* CI/CD.
* Déploiement.
* Sauvegardes.
* Observabilité.
* Monitoring.
* Gestion des configurations.
* Releases automatisées.
* Documentation d’auto-hébergement.

### Agent 11 — Technical Writer

Identifiant : technical-writer

Responsabilités :

* Documentation utilisateur.
* Documentation développeur.
* Guides d’installation.
* Documentation d’architecture.
* Documentation des API.
* Changelog.
* Guides de contribution.
* Documentation des procédures de restauration.

### Agent 12 — Code Reviewer

Identifiant : code-reviewer

Responsabilités :

* Revue indépendante des modifications.
* Qualité du code.
* Maintenabilité.
* Complexité.
* Respect de l’architecture.
* Identification des régressions.
* Validation des critères d’acceptation.
* Détection du code mort et des abstractions inutiles.

L’agent reviewer ne doit pas approuver automatiquement les modifications.

## 5. Règles d’orchestration

Le Lead Architect reste responsable des décisions finales et de l’intégration.

Règles :

1. Activer uniquement les agents utiles à la tâche en cours.
2. Ne pas lancer tous les agents simultanément par défaut.
3. Paralléliser les tâches indépendantes.
4. Identifier les dépendances avant de commencer l’implémentation.
5. Définir les contrats d’API et les interfaces partagées avant les développements parallèles.
6. Éviter les modifications concurrentes des mêmes fichiers.
7. Utiliser des branches dédiées ou des Git worktrees lorsque pertinent.
8. Intégrer régulièrement les changements.
9. Exiger une revue indépendante pour les fonctionnalités significatives.
10. Exécuter les tests avant de considérer une tâche comme terminée.
11. Documenter les décisions techniques importantes.
12. Maintenir une branche principale fonctionnelle.
13. Respecter les permissions configurées par l’utilisateur.
14. Ne jamais prétendre qu’un agent, un test ou une action a été exécuté si ce n’est pas le cas.

Utilise les sous-agents natifs de Claude Code.

Si les Agent Teams sont disponibles et explicitement activés, utilise-les pour les chantiers nécessitant une coordination directe entre agents.

Sinon, assure l’orchestration via les sous-agents et le système de tâches disponible.

Ne dépends pas d’une fonctionnalité expérimentale pour le fonctionnement du projet.

## 6. Périmètre fonctionnel complet

### Module A — Gestion des collections

* Création de collections personnalisées.
* Nombre d’arbres non limité artificiellement.
* Fiche individuelle par arbre.
* Identifiant unique.
* Nom personnalisé.
* Nom scientifique.
* Espèce et cultivar.
* Date d’acquisition.
* Provenance.
* Prix d’acquisition.
* Âge réel ou estimé, avec indication d’incertitude.
* Nombre d’années de formation.
* Localisation dans le jardin.
* Exposition.
* Statut sanitaire.
* Style actuel.
* Style envisagé.
* Stade de développement.
* Objectifs personnalisés.
* Tags.
* Recherche et filtrage.
* Archivage.
* Gestion des arbres vendus, offerts ou perdus.
* Génération d’étiquettes QR code.
* Accès à la fiche d’un arbre via son QR code.

Stades de développement :

* Semis.
* Bouture.
* Jeune plant.
* Pré-bonsaï.
* Développement du nebari.
* Grossissement du tronc.
* Construction des charpentières.
* Ramification.
* Raffinement.
* Arbre mature.

Permettre les stades simultanés lorsque cela correspond à la réalité horticole.

### Module B — Journal horticole (Kifu)

Chaque arbre possède un journal chronologique complet.

Types d’événements :

* Observation.
* Arrosage.
* Fertilisation.
* Rempotage.
* Taille racinaire.
* Taille structurelle.
* Taille d’entretien.
* Pincement.
* Ligature.
* Déligaturage.
* Haubanage.
* Défoliation.
* Marcottage.
* Greffe.
* Bouturage.
* Travail du bois mort.
* Traitement phytosanitaire.
* Changement d’exposition.
* Mise en pleine terre.
* Sortie de pleine terre.
* Changement de pot.
* Floraison.
* Fructification.
* Relevé de croissance.
* Événement personnalisé.

Chaque événement doit pouvoir contenir :

* Date et heure.
* Type d’intervention.
* Description.
* Objectif recherché.
* Technique utilisée.
* Photos avant et après.
* Produits ou matériaux utilisés.
* Quantités et unités lorsque pertinentes.
* Résultat observé ultérieurement.
* Prochaine action envisagée.
* Niveau de sévérité de l’intervention.
* Tags.

Permettre la modification, l’antidatage et la réalisation d’interventions groupées sur plusieurs arbres.

### Module C — Historique photographique

* Galerie par arbre.
* Chronologie photographique.
* Classement par année et saison.
* Photos de face, arrière, côtés et dessus.
* Photos du nebari et des racines.
* Photos du tronc.
* Photos de détail.
* Comparaison avant/après.
* Comparaison côte à côte.
* Superposition avec curseur d’opacité.
* Conservation de l’image originale.
* Rotation et recadrage non destructifs.
* Alignement manuel.
* Alignement automatique en fonctionnalité avancée.
* Compression configurable.
* Génération de miniatures.
* Import de photos existantes.
* Prise de photos depuis un téléphone.
* Rappels photographiques périodiques.
* Repères visuels permettant de reproduire un ancien angle de prise de vue.
* Création de timelapses à partir de photographies.
* Gestion optionnelle des données EXIF.
* Suppression des métadonnées sensibles lors des exports publics.

### Module D — Annotation et conception

Ce module doit constituer un différenciateur majeur de Bonsai Craft.

Permettre de dessiner directement sur une photographie :

* Branches à conserver.
* Branches à supprimer.
* Branches à raccourcir.
* Branches à ligaturer.
* Branches de sacrifice.
* Zones de bois mort envisagées.
* Nouvelle ligne de tronc.
* Future silhouette.
* Potentiel emplacement des racines.
* Position de la cime.
* Face avant envisagée.
* Nouvel angle de plantation.

Fonctionnalités :

* Calques.
* Couleurs configurables.
* Flèches.
* Traits libres.
* Texte.
* Annuler/rétablir.
* Masquage des annotations.
* Versionnement des plans.
* Plusieurs propositions de design pour un même arbre.
* Export des annotations.
* Comparaison des propositions.
* Conversion d’une annotation en tâche de formation.

Les annotations doivent rester séparées de la photographie originale et être conservées sous forme structurée.

### Module E — Suivi quantitatif

Permettre les mesures suivantes :

* Hauteur.
* Largeur de la couronne.
* Diamètre du tronc.
* Circonférence du tronc.
* Diamètre à différentes hauteurs.
* Diamètre du nebari.
* Hauteur de la première charpentière.
* Longueur et diamètre des branches.
* Taille moyenne des feuilles.
* Longueur des entre-nœuds.
* Dimensions du pot.
* Toute mesure personnalisée.

Pour chaque mesure :

* Date.
* Unité.
* Méthode.
* Point de référence.
* Incertitude éventuelle.
* Photo associée.

Visualisations :

* Courbes de croissance.
* Variation annuelle.
* Comparaison de plusieurs arbres.
* Rapport hauteur/diamètre.
* Évolution de la conicité.
* Évolution du nebari.
* Comparaison entre pleine terre et caisse de culture.
* Comparaison des techniques culturales.

Une mesure issue d’une photo doit être explicitement présentée comme une estimation et nécessiter une référence d’échelle fiable.

### Module F — Gestion des branches

Créer un registre optionnel des branches importantes, sans imposer de modéliser chaque petite ramification.

Pour chaque branche :

* Identifiant.
* Position.
* Branche parente.
* Rôle.
* Photo de référence.
* Diamètre.
* Longueur.
* Orientation.
* Historique.
* Phase de développement.
* Objectif.
* Statut.

Rôles possibles :

* Charpentière.
* Branche secondaire.
* Prolongement du tronc.
* Future cime.
* Branche de sacrifice.
* Branche temporaire.
* Bois mort.

Permettre :

* Représentation simplifiée de la structure.
* Suivi de la croissance des branches de sacrifice.
* Planification de leur suppression.
* Suivi des ligatures.
* Gestion du matériau et du diamètre du fil.
* Suivi des haubans.
* Rappels d’inspection.
* Association des branches aux annotations photographiques.

### Module G — Plan de formation pluriannuel

Chaque arbre doit disposer d’un plan de développement indépendant.

Exemples d’objectifs :

* Développer un nebari radial.
* Atteindre un diamètre de tronc de 50 mm.
* Corriger une conicité inversée.
* Créer une nouvelle ligne de tronc.
* Former trois charpentières.
* Obtenir une ramification secondaire.
* Développer une silhouette méditerranéenne.
* Passer d’une caisse de culture à un pot définitif.

Fonctionnalités :

* Objectifs mesurables ou qualitatifs.
* Phases de développement.
* Jalons.
* Dépendances entre interventions.
* Échéances indicatives.
* Conditions de réussite.
* Conditions préalables.
* Réévaluation périodique.
* Historique des changements de stratégie.
* Visualisation sous forme de timeline.
* Avancement basé sur les résultats observés, et non uniquement sur le temps écoulé.
* Possibilité de reporter une intervention si l’arbre n’est pas prêt.

Ne jamais présenter la croissance biologique comme un processus déterministe.

### Module H — Calendrier et tâches

* Calendrier mensuel.
* Calendrier annuel.
* Vue agenda.
* Tâches individuelles.
* Tâches groupées.
* Tâches récurrentes.
* Rappels configurables.
* Notifications.
* Historique des tâches terminées.
* Report.
* Priorités.
* Dépendances.
* Synchronisation ou export iCalendar en fonctionnalité avancée.
* Conditions horticoles préalables.
* Rappels d’observation plutôt qu’ordres automatiques lorsque nécessaire.

Exemples :

* Vérifier une ligature.
* Inspecter les racines.
* Observer la reprise végétative.
* Réévaluer une branche de sacrifice.
* Préparer le rempotage.
* Mesurer le diamètre du tronc.
* Photographier les quatre faces.

Un rappel d’arrosage doit inviter à vérifier le besoin en eau, pas affirmer qu’un arbre doit être arrosé à intervalle fixe.

### Module I — Base de connaissances des espèces

Créer une base extensible d’espèces adaptées au bonsaï.

Informations :

* Noms communs et scientifiques.
* Famille botanique.
* Caractéristiques.
* Exposition.
* Rusticité.
* Sensibilité des racines au gel.
* Substrats adaptés.
* Besoins hydriques.
* Fertilisation.
* Réaction à la taille.
* Capacité de repercement sur vieux bois.
* Tolérance à la taille racinaire.
* Tolérance à la défoliation.
* Aptitude à la ligature.
* Périodes d’intervention.
* Techniques de multiplication.
* Maladies et ravageurs.
* Styles adaptés.

Commencer par quelques espèces correctement documentées :

* Olea europaea.
* Olea europaea var. sylvestris.
* Acer palmatum.
* Ulmus parvifolia.
* Juniperus.
* Pinus.
* Ficus.
* Rhododendron.
* Magnolia stellata.
* Carpinus betulus.

Prévoir des sources

> *Fin du texte reçu. La suite du module I et les éventuels modules suivants restent à ajouter ici.*
