# Chronos Interne (première version de travail)

Application React/Vite/TypeScript + Capacitor Android. Études Chargement/Déchargement, horodatage à la milliseconde, historique, rapports PDF, stockage local, thème clair/sombre, base de synchronisation Firebase.

## Installation
1. Créer un dépôt GitHub vide, puis y envoyer **le contenu décompressé** du ZIP (pas le ZIP lui-même).
2. Sur ordinateur : `npm install`, puis `npm run dev` pour prévisualiser.
3. GitHub Actions > Build Android APK > Run workflow. Télécharger l'artefact `chronos-interne-apk-debug`, puis installer l'APK.
4. Pour Firebase, créer un projet Firebase, activer Authentication (Google) et Cloud Firestore, appliquer `firestore.rules`, puis renseigner les quatre variables de `.env.example` dans un fichier `.env` local ou comme secrets GitHub Actions.

## Limites connues à corriger avant usage professionnel
- Connexion Google via popup : destinée au Web; l'APK exige une authentification native/redirect adaptée et une configuration Android Firebase supplémentaire.
- Wake Lock Web : peut ne pas fonctionner dans toutes les WebViews Android. Une implémentation native Android est nécessaire pour garantir l'écran allumé.
- Le courriel ouvre un brouillon avec texte; le PDF doit être joint manuellement.
- Synchronisation Firebase : prototype simple; les suppressions et modifications simultanées entre appareils ne sont pas encore gérées de façon robuste.
- Les corrections réaffectent la catégorie d'une étape sans supprimer sa durée. Pour une suppression/recomposition chronologique complète, prévoir un éditeur dédié.
- Le chronométrage affiché à la milliseconde n'est pas une garantie métrologique de précision à 1 ms.
- Le rapport doit être vérifié avant utilisation officielle. Ne pas enregistrer de données personnelles réelles avant validation des règles et du traitement des données.
