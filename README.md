# GT · Poste C2 – CDACO/CCS Dakar

Application de salle C2 (armement des postes, vols du jour, radios, journal, relève, détresse).

Deux versions sont publiées côte à côte :

| Version | Dossier | Adresse | Données |
|---|---|---|---|
| v1 (site statique) | `public/` | `/gt/` | dans le navigateur de chaque appareil |
| v2 Cidolfus (React) | `app/` | `/gt/app/` | base en ligne Neon (Postgres) ; mode démo si elle n'est pas configurée |

## Structure
- `public/` : la v1
- `app/` : la v2 (voir `app/README.md`)
- `docs/` : analyse, conception, audit juridique
- `.github/workflows/pages.yml` : déploiement des deux versions à chaque push sur `main`
- `.github/workflows/app-ci.yml` : contrôles de la v2 (types, lint, tests, audit, build)

## Déploiement
1. Settings > Pages > Source : **GitHub Actions**
2. Chaque modification poussée sur `main` redéploie le site.
3. Adresse : `https://<utilisateur>.github.io/<nom-du-dépôt>/`

## Mobile (v1)
- Installable comme application (PWA) : Safari > Partager > Sur l’écran d’accueil ; Chrome Android > Installer l’application.
- Fonctionne hors ligne après la première visite.
- Pour une application de store plus tard : empaquetage avec Capacitor à partir du dossier `public/`.

## Sécurité
Dépôt public = code public. Ne jamais y mettre de données réelles (noms, vols, informations classifiées).
Le code contient déjà des procédures de détresse et la liste des postes et des radios : à faire valider par le commandement (voir `docs/audit-juridique.md`).
