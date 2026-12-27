# Audit juridique — GT · Poste C2

Date : 15/12/2026. Recherche dans le code, sans modification.

| Point | État | Fichier:ligne | Correction proposée |
|---|---|---|---|
| 1. Polices Google | ✅ | `public/css/style.css:5` | Polices système uniquement, aucun appel externe |
| 2. Enregistrement de sessions / heatmaps | ✅ | — | Aucun outil d'analyse ni traceur |
| 3. Âge | ✅ (non concerné) | — | Outil interne réservé au personnel militaire qualifié ; aucune inscription publique |
| 4. E-mails marketing | ✅ (non concerné) | — | Aucun envoi d'e-mail |
| 5. Abonnements | ✅ (non concerné) | — | Pas de paiement |

## Point spécifique à ce projet ⚠️

- **Dépôt et site publics** (`github.com/ccsdakarsenegal-max/gt`, `ccsdakarsenegal-max.github.io/gt/`) : le code contient en clair les procédures de détresse (MANEX), la liste des postes et des fréquences radio. Le `noindex` (`public/index.html:6`) et `robots.txt` évitent les moteurs de recherche mais pas l'accès direct. **À faire valider par le commandement** ; sinon passer le dépôt en privé et héberger sur le réseau interne.
- **Données saisies** (noms et grades des opérateurs) : restent dans le navigateur aujourd'hui. Avec une base de données, données personnelles → loi 2008-12 (déclaration CDP) et hébergement au Sénégal (voir `docs/01-analyse-existant/analyse.md` § 5).
- **Liens Flightradar24** (22/12/2026, `app/src/lib/radar.ts`) : simples liens, aucun contenu tiers chargé dans l'application. Au clic, Flightradar24 (société suédoise) reçoit l'immatriculation consultée et l'adresse IP de l'opérateur, mais pas l'adresse de Cidolfus.
- **Liens METAR/TAF** (27/12/2026, `app/src/lib/meteo.ts`) : simples liens vers metar-taf.com, aucun contenu tiers chargé dans l'application. Au clic, ce site reçoit le code du terrain consulté et l'adresse IP de l'opérateur. L'adresse de Cidolfus n'est pas transmise (`noreferrer`).
