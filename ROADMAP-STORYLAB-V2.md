STORYLAB V2 — FEUILLE DE ROUTE

1. Vision du projet

Construire un studio multimédia intelligent, moderne et évolutif, spécialisé dans la création, la génération et l’édition d’images et de vidéos.

Storylab V2 devra être utilisable en priorité sur iPhone, avec une interface fluide, intuitive et accessible.

Le projet devra privilégier les solutions gratuites, les offres gratuites des fournisseurs et les outils open source. Aucun service payant ne devra être utilisé sans validation explicite.

2. Principes fondamentaux

* Préserver les fonctionnalités utiles de Storylab existant.
* Auditer les branches main, storylab-backup-20261219 et storylab-test-direct-agnes-20261220.
* Ne jamais modifier ou supprimer les anciennes versions pendant la reconstruction.
* Construire V2 sur une branche indépendante.
* Privilégier les modifications ciblées et testées.
* Concevoir une architecture permettant d’ajouter facilement de nouveaux fournisseurs.
* Protéger les clés API côté serveur avec chiffrement.
* Ne jamais exposer les clés API dans le navigateur.
* Prioriser la compatibilité iPhone et Safari.

3. Studio de création multimédia

3.1 Édition et génération d’images

* Génération d’images à partir de texte.
* Retouche et transformation d’images existantes.
* Création de variantes artistiques.
* Suppression et remplacement d’arrière-plan.
* Amélioration de résolution et restauration.
* Création d’affiches, illustrations, miniatures et visuels.
* Gestion des formats et dimensions.

3.2 Création et édition vidéo

* Génération vidéo à partir de texte.
* Animation d’images.
* Transformation d’images en séquences.
* Montage de plusieurs scènes.
* Transitions et effets.
* Ajout de musique, voix et bruitages.
* Sous-titres automatiques.
* Gestion des durées et formats.
* Export des vidéos finales.

3.3 Autres formats créatifs

* Présentations visuelles.
* Storyboards.
* Contenus pour réseaux sociaux.
* Supports promotionnels.
* Histoires illustrées.
* Contenus multimédias personnalisés.

4. Assistant IA discret et facultatif

L’assistance IA doit rester disponible sans devenir envahissante.

Conserver les possibilités déjà présentes dans Storylab :

* Générer automatiquement un texte à partir d’une idée.
* Proposer des concepts artistiques.
* Imaginer des ambiances et directions visuelles.
* Proposer des scènes et des compositions.
* Améliorer un texte existant.
* Suggérer des corrections et variantes.
* Aider à construire un scénario complet.

L’utilisateur doit toujours pouvoir travailler manuellement.

Les propositions IA seront accessibles discrètement à travers des commandes contextuelles telles que :

* Proposer avec l’IA.
* Générer un texte.
* Imaginer une direction artistique.
* Améliorer ma création.
* Suggérer des variantes.

Aucune génération ne doit être imposée automatiquement.

5. Gestionnaire de fournisseurs et de clés API

Créer un espace dédié permettant d’ajouter, configurer, tester et gérer différents fournisseurs.

Familles de fournisseurs

* Génération d’images.
* Édition et retouche d’images.
* Génération vidéo.
* Animation d’images.
* Audio, voix et bruitages.
* Traitement et amélioration multimédia.

Gestion des fournisseurs

* Ajout de clés API.
* Enregistrement sécurisé.
* Test de connexion.
* Activation et désactivation.
* Sélection des modèles.
* Suivi des quotas.
* Suivi des limites gratuites.
* Historique d’utilisation.
* Détection des erreurs.
* Basculement vers un fournisseur alternatif.

Politique de gratuité

Privilégier :

1. Les outils open source utilisables gratuitement.
2. Les API réellement gratuites.
3. Les offres gratuites avec quotas.
4. Les solutions auto-hébergeables lorsque cela est réaliste.

Chaque fournisseur devra être vérifié avant intégration : disponibilité, conditions d’utilisation, quotas, restrictions, coûts éventuels et politique de conservation des données.

Aucun dépassement de quota payant ni achat de crédits automatique.

6. Intégration avec AI Hub

AI Hub devra servir de passerelle vers les fournisseurs et modèles IA.

Objectifs :

* Réutiliser les connexions et capacités existantes.
* Centraliser autant que possible l’accès aux modèles.
* Sélectionner les modèles selon les besoins.
* Gérer les fournisseurs indisponibles.
* Prévoir des solutions de secours.
* Éviter les duplications de gestion des clés et des fournisseurs.

7. Intégration avec ANGUS

ANGUS pourra agir comme orchestrateur intelligent de Storylab.

Ses responsabilités :

* Comprendre les demandes complexes.
* Décomposer une création en étapes.
* Sélectionner les compétences nécessaires.
* Organiser les appels aux différents moteurs.
* Suivre l’avancement des projets.
* Proposer des améliorations.
* Conserver le contexte utile des créations.
* Demander validation avant les actions importantes.

Storylab restera responsable de son interface et de ses fonctions multimédias.

8. Architecture technique

Prévoir des modules indépendants :

* Interface utilisateur.
* Authentification et gestion des comptes.
* Gestion des projets.
* Moteur de création.
* Moteur de génération d’images.
* Moteur de génération vidéo.
* Traitement audio.
* Gestionnaire de fournisseurs.
* Connexion AI Hub.
* Connexion ANGUS.
* Stockage et historique.
* Gestion des quotas et consommations.

Prévoir des interfaces communes pour les fournisseurs afin de faciliter leur remplacement ou leur ajout.

La défaillance d’un fournisseur ne devra pas entraîner la panne de l’ensemble de Storylab.

9. Interface et expérience utilisateur

* Conception mobile-first.
* Compatibilité iPhone et Safari.
* Navigation simple.
* Interface moderne et fluide.
* Chargements et progressions clairement visibles.
* Prévisualisation des créations.
* Gestion simple des projets.
* Messages d’erreur compréhensibles.
* Suggestions IA discrètes.
* Pas de commandes inutiles.
* Aucun indicateur rouge décoratif ou alarmiste.

10. Sécurité et fiabilité

* Authentification Firebase conservée et auditée.
* Clés API chiffrées côté serveur.
* Vérification des autorisations sur chaque route sensible.
* Aucun secret dans le code client.
* Contrôle des quotas.
* Gestion des erreurs et des délais d’attente.
* Journalisation sans données sensibles.
* Protection des données des utilisateurs.
* Tests des accès et des permissions.

Une attention particulière devra être portée à la compatibilité des relais serveur avec les fournisseurs protégés par Cloudflare, notamment le problème 1015 rencontré avec Agnes.

11. Feuille de route de développement

Phase 1 — Audit

* Examiner les trois branches Storylab.
* Inventorier les fonctionnalités existantes.
* Identifier les fonctions fiables et celles à corriger.
* Examiner le fonctionnement d’Agnes.
* Examiner les connexions AI Hub et ANGUS.
* Identifier les éléments réutilisables.

Phase 2 — Conception

* Définir les écrans.
* Définir l’architecture.
* Définir les modules.
* Définir les interfaces entre les projets.
* Établir la stratégie de gratuité.

Phase 3 — Fondations

* Créer la nouvelle branche.
* Mettre en place l’interface.
* Reprendre l’authentification.
* Mettre en place les projets et le stockage.
* Sécuriser les API.

Phase 4 — Gestionnaire IA

* Ajouter le registre des fournisseurs.
* Ajouter les clés API.
* Ajouter les tests de connexion.
* Ajouter le suivi des quotas.
* Ajouter les mécanismes de secours.

Phase 5 — Intelligence

* Connecter AI Hub.
* Connecter ANGUS.
* Ajouter les compétences multimédias.
* Ajouter les propositions IA contextuelles.
* Mettre en place le fonctionnement avec validation utilisateur.

Phase 6 — Studio multimédia

* Réintégrer la génération de texte.
* Ajouter les outils d’images.
* Ajouter les outils vidéo.
* Ajouter l’audio et le montage.
* Ajouter les exports.

Phase 7 — Tests

* Tester chaque fournisseur.
* Tester les erreurs et quotas.
* Tester les solutions de secours.
* Tester les projets et sauvegardes.
* Tester les créations sur iPhone.
* Vérifier la sécurité.
* Corriger avant toute mise en production.

12. Conditions de validation de Storylab V2

La V2 ne sera considérée comme prête que lorsque :

* Les anciennes fonctions utiles auront été auditées et reprises.
* Les images pourront être générées et éditées.
* Les vidéos pourront être préparées et assemblées.
* Plusieurs fournisseurs pourront être configurés.
* Les clés seront protégées côté serveur.
* Les quotas et limitations seront visibles.
* AI Hub sera intégré.
* ANGUS pourra orchestrer les créations.
* L’assistance IA restera facultative et discrète.
* L’application sera fluide sur iPhone.
* Les tests de sécurité et de fonctionnement seront validés.

13. Règle de développement

Chaque phase devra être réalisée, testée et validée avant de passer à la suivante.

Aucune modification destructive de l’ancienne version.

Aucun service payant sans autorisation.

Objectif final : faire de Storylab V2 un studio multimédia intelligent, évolutif, sécurisé et accessible gratuitement autant que possible.