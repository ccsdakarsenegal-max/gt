# GT · Poste C2 – CDACO/CCS Dakar

Tableau de bord de salle C2 (armement des postes, vols du jour, radios, relève, feuille de route, détresse).
Site statique : aucun serveur, les données restent dans le navigateur de chaque appareil.

## Structure
- `public/` : le site (index.html, css/, js/, icons/, manifest, service worker)
- `.github/workflows/pages.yml` : déploiement automatique sur GitHub Pages à chaque push sur `main`

## Déploiement
1. Settings > Pages > Source : **GitHub Actions**
2. Chaque modification poussée sur `main` redéploie le site.
3. Adresse : `https://<utilisateur>.github.io/<nom-du-dépôt>/`

## Mobile
- Installable comme application (PWA) : Safari > Partager > Sur l’écran d’accueil ; Chrome Android > Installer l’application.
- Fonctionne hors ligne après la première visite.
- Pour une application de store plus tard : empaquetage avec Capacitor à partir du dossier `public/`.

## Sécurité
Dépôt public = code public. Ne jamais y mettre de données réelles (noms de patients, informations classifiées).
