# GT v2 — Workflow, rôles et données

Date : 15/12/2026 · Statut : **à valider par Sam** avant les maquettes définitives et le code.

## 1. Principe

Un seul tableau de bord **partagé** pour toute la salle C2 : chaque opérateur se connecte avec son compte, prend son poste, et tout ce qu'il fait est vu en direct par les autres et tracé à son nom dans la main courante.

## 2. Rôles

| Rôle | Qui | Peut |
|---|---|---|
| **Opérateur** | MC, FC, AC, TPO, ASO, SMO | Prendre un poste, faire sa check-list, armer, signaler un défaut ; saisir et mettre à jour les vols ; écrire en main courante ; déclencher et dérouler une procédure de détresse ; mettre à jour les radios (SMO) |
| **Chef de salle** | Officier responsable de la vacation | Tout ce que fait l'opérateur + générer et signer la relève, gérer la feuille de route, voir l'historique complet |
| **Administrateur** | 1 à 2 personnes | Valider les demandes d'accès, désactiver un compte, réinitialiser un mot de passe, changer un rôle. **Interface pas construite en v2.0** (voir § 4) |

Le poste (MC, FC…) n'est **pas** un rôle : c'est ce qu'on prend à chaque vacation. Un même opérateur peut être FC un jour et AC le lendemain, s'il a la qualification.

## 3. Identifiant : matricule + mot de passe

- Connexion par **matricule** et mot de passe. Pas d'e-mail : tout le personnel n'a pas d'adresse professionnelle, et on évite un service d'envoi d'e-mails.
- Techniquement : le matricule devient l'identifiant Supabase `matricule@cidolfus.local` (jamais affiché ni utilisé pour écrire).
- Mot de passe oublié → l'administrateur le réinitialise (pas d'e-mail de récupération).
- Déconnexion automatique après 12 h (une vacation).

## 4. Création des utilisateurs (sans écran admin)

```
Opérateur                    Système                       Administrateur
─────────                    ───────                       ──────────────
Ouvre GT
"Demander un accès"
Saisit : matricule, grade,
nom complet, unité,
qualifications, mot de passe ──▶ Compte créé, statut
                                 EN ATTENTE
                                 Écran "Demande envoyée"
                                 (aucun accès aux données)
                                                           Vérifie l'identité
                                                           Active le compte (v2.0 : script
                                                           `npm run activer <matricule> <rôle>`
                                                           ou tableau Supabase ; v2.x : écran admin)
Se reconnecte ◀──────────────── Statut ACTIF, rôle attribué
Accède à GT
```

- Statuts d'un compte : `en_attente` → `actif` → `desactive` (jamais supprimé : la main courante garde le nom de l'auteur).
- Un compte `en_attente` ou `desactive` est bloqué par la base elle-même (règles RLS), pas seulement par l'écran.
- Le **premier administrateur** est créé par script (`npm run create-admin`), comme sur RELAYA.
- Qualifications déclarées à l'inscription, **confirmées** par l'admin à l'activation : seules les qualifications confirmées permettent d'armer un poste.

## 5. Parcours d'une vacation

1. **Connexion** (matricule + mot de passe).
2. **Prise de service** : l'opérateur choisit son poste parmi ceux pour lesquels il est qualifié et qui sont libres. Un poste = une seule personne à la fois.
3. **Armement** : check-list du poste (MANEX ch. 3 § 1.1–1.2). Le bouton « Armer » n'est actif que lorsque tout est coché. Chaque case cochée est horodatée. → entrée automatique en main courante « Poste FC armé par Ltt Diop ».
4. **En cours de vacation** :
   - Vols du jour : saisie, FPL (Reçu / Vérifié / Clos), phase (À venir → Décollé → Atterri…). Retard signalé automatiquement 15 min après l'H/DEP.
   - Radios : le SMO met à jour l'état (Non vérifiée / OK / Panne + observation).
   - Main courante : entrées libres ; « Important » cochable.
   - Défaut : l'opérateur signale un défaut **avec un motif obligatoire** → poste désarmé, alerte sur le tableau de bord.
5. **Détresse** : bouton toujours visible. Ouvre un **événement** horodaté ; chaque point de la check-list est horodaté à la seconde quand on le coche ; clôture avec résumé → entrée « Important » en main courante.
6. **Relève** : le chef de salle génère le compte rendu (postes, radios, vols, points à suivre, événements). Le sortant **signe**, l'entrant **prend connaissance** (deux horodatages). Les postes sont libérés pour la vacation suivante.

## 6. Règles de traçabilité

- **Main courante en ajout seul** : aucune entrée ne peut être modifiée ni supprimée, même par l'admin (bloqué en base). Une erreur se corrige par une nouvelle entrée « Rectificatif » liée à l'originale.
- Chaque action importante écrit automatiquement en main courante (armement, défaut, panne radio, changement de phase d'un vol, détresse, relève).
- Heure serveur en UTC (Z), jamais l'heure du poste.
- Suppression d'un vol = « Annulé » (statut), pas d'effacement.

## 7. Base de données : Supabase (offre gratuite)

**Pourquoi** : simple (tableau web pour voir les données), gratuite (500 Mo, largement suffisant : quelques Mo par an), accessible depuis n'importe quel poste avec un navigateur, et c'est notre socle habituel (Postgres + comptes + temps réel + règles d'accès en base).

| Besoin | Réponse Supabase |
|---|---|
| Comptes | Supabase Auth (matricule → identifiant interne) |
| Partage en direct | Realtime : un vol saisi par le FC apparaît chez le MC sans recharger |
| Droits | RLS : règles écrites dans la base, impossibles à contourner depuis le navigateur |
| Main courante infalsifiable | Pas de droit `UPDATE`/`DELETE` sur `journal` |

**Limites de l'offre gratuite, à connaître** :
- Le projet se met en pause après 7 jours sans aucune activité (sans effet si la salle l'utilise tous les jours).
- Pas de sauvegarde automatique téléchargeable → export hebdomadaire par script.
- Données hébergées en Europe (région Paris). Pour la mise en production réelle, le commandement doit l'accepter ; sinon on bascule sur Supabase **auto-hébergé** sur un serveur interne : **même code, aucune réécriture**.

## 8. Modèle de données

| Table | Colonnes principales | Notes |
|---|---|---|
| `profils` | id (= auth), matricule, grade, nom_complet, unite, role, statut, cree_le | role : operateur / chef_salle / admin ; statut : en_attente / actif / desactive |
| `postes` | code (MC, FC, AC, TPO, ASO, SMO), libelle, qualification_requise, phases | Données fixes |
| `controles` | id, poste_code, ordre, libelle, reference_manex | Check-list de chaque poste, modifiable par l'admin |
| `qualifications` | profil_id, poste_code, confirmee_par, confirmee_le | Qui peut armer quoi |
| `prises_de_service` | id, poste_code, profil_id, debut, arme_le, defaut_motif, defaut_le, fin | Une ligne par vacation et par poste ; un seul poste ouvert à la fois (index unique partiel) |
| `controles_coches` | prise_id, controle_id, coche_le | Horodatage de chaque case |
| `vols` | id, jour, escadron, type, indicatif, aeronef, mission, depart, arrivee, h_dep, date_arr, h_att, fpl, phase, cree_par | phase « Annulé » au lieu de supprimer |
| `radios` | code, etat, controle_le, controle_par, observation | 7 lignes fixes |
| `journal` | id, horodatage (serveur), auteur_id, type (auto / libre / rectificatif), texte, important, rectifie_id | **Ajout seul** |
| `detresses` | id, ouverte_le, ouverte_par, close_le, resume | |
| `detresse_points` | detresse_id, point_code, coche_le, coche_par | |
| `releves` | id, genere_le, contenu, sortant_id, signe_le, entrant_id, pris_connaissance_le | |
| `axes`, `notes` | comme la v1 + auteur | Feuille de route (chef de salle) |

## 9. Architecture technique

- **React + Vite + TypeScript + TanStack Query**, à partir du modèle `raisu-starter-admin`.
- Couches : page → hook → service → Supabase. Aucune page n'appelle Supabase directement.
- **PWA** : installable sur tablette, hors ligne en lecture (dernière situation connue), file d'attente des saisies si la connexion tombe.
- Hébergement du site : GitHub Pages (déjà en place) ou Vercel. Dépôt **privé** recommandé.
- Tests : Vitest (règles métier : retard, armement), tests RLS (un opérateur ne peut pas modifier le journal), Playwright (connexion → armement → relève).

## 10. Hors périmètre v2.0

Écran d'administration (§ 4), statistiques, export PDF signé, application de store.

## 11. Points validés par Sam (15/12/2026)

Les 4 points ci-dessous sont **validés tels que proposés**.

1. Connexion par **matricule** (et non e-mail) — OK ?
2. Inscription libre + validation par l'admin — OK, ou comptes créés uniquement par l'admin ?
3. Supabase gratuit (Europe) pour le développement et le pilote, auto-hébergé pour la production — OK ?
4. Rôle « Chef de salle » distinct de l'opérateur — correspond au fonctionnement réel de la salle ?

## 12. Décisions de design

- 15/12/2026 — Maquettes v2 noir et blanc : https://claude.ai/artifact/7qABsWjxpeBDgsaZtxM5oi
- 15/12/2026 — Tableau de bord : **version A retenue** (vue de toute la salle : indicateurs, postes en carrousel, vols, radios). Version B écartée.
- 15/12/2026 — Nom de l'application : **Cidolfus**. Adresse interne des comptes : `<matricule>@cidolfus.local`.
- 15/12/2026 — Code v2 dans `app/` (React + Vite, depuis `raisu-starter-admin`). Le site v1 (`public/`) reste en ligne tant que la v2 n'est pas prête.
- 15/12/2026 — Demande d'accès : les infos du profil partent dans les métadonnées de `signUp` ; un trigger créera `profils` (statut `en_attente`) et les qualifications non confirmées. **Réglage Supabase obligatoire : désactiver la confirmation par e-mail** (adresses internes `@cidolfus.local`, aucun e-mail envoyé).
- 15/12/2026 — Grades proposés à l'inscription : Sgt, Sgt-chef, Adj, Adj-chef, Asp, S/Ltt, Ltt, Cne, Cdt, Lt-col, Col — **à confirmer par Sam**.
- 15/12/2026 — Couleurs : plus de hachures. Deux couleurs seulement : **rouge** #C62828 (erreur, retard, panne, défaut) et **vert** #1B7F3B (armé, radio OK, étape faite). Le reste reste noir et blanc ; chaque état garde son mot.
- 15/12/2026 — **Base de données : Neon** (au lieu de Supabase), choix de Sam. Projet `cidolfus` (id `empty-dream-37407806`), région AWS Frankfurt, compte Neon relié au GitHub raisu01. Connexion par **Neon Auth (Better Auth)**, vérification e-mail désactivée ; lecture/écriture depuis le navigateur par la **Data API** avec le JWT, sécurité par RLS (`auth.uid()`). Tables : `db/migrations/001_profils.sql` (appliquée le 15/12). Une demande d'accès crée le compte Better Auth puis la fiche `profils` en attente ; la RLS interdit à l'utilisateur de se mettre lui-même actif ou admin.
- Point d'attention Neon : « n'importe qui sur le web peut créer un compte » (pas encore de restriction des inscriptions chez Neon). Sans fiche `profils` active, un compte n'ouvre rien dans l'app. Connexion Google (clés partagées Neon) activée par défaut : à couper avant la mise en service.
- 15/12/2026 — Parcours vérifié de bout en bout sur Neon avec un compte fictif `TEST0001` : demande → fiche `en_attente` + qualifications non confirmées ; connexion refusée tant qu'en attente ; mauvais mot de passe et matricule déjà inscrit bien traduits ; après activation manuelle (`update profils set statut = 'actif'`), connexion acceptée. RLS vérifiée : l'utilisateur ne peut ni modifier sa fiche (rôle), ni créer une fiche active, ni se confirmer une qualification. **Compte TEST0001 à supprimer avant la mise en service** (identifiants dans `app/.env.local`, non versionné).

### 15/12/2026 — Cœur de la vacation livré (v2.0)

- Écrans : Tableau de bord (prise de service, check-list, armement, défaut avec motif, quitter le poste, état des 6 postes, compteurs), Vols du jour (saisie, phase, FPL, retard automatique à H/DEP + 15 min), Radios, Main courante (ajout seul), Comptes (admin : activer, refuser, confirmer les qualifications, rôle, désactiver), Demande envoyée.
- Base : migrations `app/db/migrations/001` à `004`, appliquées sur Neon. Les règles sont dans la base (triggers + RLS) : qualification confirmée pour prendre un poste, check-list complète pour armer, motif obligatoire, main courante en ajout seul, radios réservées au SMO armé / chef de salle / admin, un admin ne modifie pas son propre compte. Chaque action importante écrit en main courante.
- Partage : rafraîchissement toutes les 10 s (pas encore de temps réel).
- Une modification faite depuis la console Neon (SQL) n'écrit pas en main courante (pas d'auteur connecté).
- Mise en ligne : GitHub Pages, sous `/gt/app/` (la v1 reste à `/gt/`), construite par `.github/workflows/pages.yml` à chaque push sur `main`. URLs Neon dans les variables du dépôt. Domaine `ccsdakarsenegal-max.github.io` ajouté aux domaines de confiance de Neon Auth.
- DÉTRESSE (migration 005) : bouton rouge toujours visible dans l'en-tête, bandeau rouge sur tous les écrans tant qu'une détresse est ouverte (une seule à la fois), points A (recueil) et B (actions) horodatés à la seconde avec leur auteur, clôture avec résumé obligatoire → entrée « Important ».
- Relève (migration 005) : le chef de salle (ou l'admin) génère le compte rendu (postes, radios, vols, points à suivre, événements importants du jour) et le signe ; la signature libère tous les postes ; l'entrant, forcément une autre personne, prend connaissance. Deux horodatages, rien ne se modifie ensuite.
- Pas encore faits : Feuille de route, déconnexion automatique à 12 h, mode hors ligne (PWA).

### 19/12/2026 — Administration

- Écran Administration complet (comptes, invitations, postes, historique, badge des demandes) et limite du mot de passe oublié : voir `administration.md`. Migration `009_administration.sql`, à appliquer sur Neon **avant** la mise en ligne.

### 19/12/2026 — Suivi de vol (migration 008, à appliquer avant la mise en ligne)

- États affichés : Prévus, Retardés, En l'air (Décollé ou Dérouté), En escale, Atterris, Annulés. Chaque vol est dans un seul état.
- Transitions, heures réelles et historique (`vols_historique`) contrôlés par la base (trigger `trace_vol`). Heure réelle = heure du serveur, ou heure saisie (jamais future, jamais avant l'étape précédente).
- Report : même vol, phase « Retardé », nouvelle date et heures ; le premier départ prévu est gardé.
- Vue `vols_suivis` : vols du jour UTC + tout vol non terminé d'un autre jour. Les anciens vols jamais clos réapparaissent donc : les clore une fois (Atterrir ou Annuler).
- Clic erroné : « Historique » puis « Corriger la dernière action » (motif obligatoire, trace conservée, fonction `corriger_vol`).
- Mise en ligne : 1) appliquer `008` sur Neon ; 2) rafraîchir le cache de schéma de la Data API ; 3) merger. Dans l'autre ordre, la liste des vols est en erreur.

### 23/12/2026 — Feuille de route et briefing (migration 010, à appliquer avant la mise en ligne)

- `/feuille` : axes (responsable, échéance, avancement, archivage) et notes d'action. Écriture : chef de salle et admin ; lecture : comptes actifs ; aucune suppression.
- `/briefing` : synthèse du jour imprimable à partir des données déjà saisies.
- Mise en ligne : 1) appliquer `010` sur Neon ; 2) rafraîchir le cache de schéma de la Data API ; 3) merger.

### 27/12/2026 — Rapport d'activité (aucune migration)

- `/rapport` : vue par jour, semaine (lundi → dimanche), mois ou période libre (un an au plus), en jours UTC. La période est dans l'adresse. Imprimable.
- Contenu : vols, temps de vol, actions faites / échéances / retards, axes, EVASAN et SAR, détresses, événements importants. Tout vient des données déjà saisies.
- Limites : une action est « faite » à la date de sa dernière modification ; l'avancement des axes et les retards sont ceux du jour, car la base ne garde pas leur historique.

### 27/12/2026 — Historique des vols (aucune migration)

- `/vols` : onglets En cours, Jour, Semaine, Mois, Période (même sélecteur que le rapport). Hors « En cours », tous les vols prévus sur la période, groupés par jour, terminés et annulés compris ; une ligne s'ouvre sur la fiche complète.
- Un vol reporté apparaît à sa nouvelle date (la première reste écrite sur sa fiche).

### 27/12/2026 — Vols par escadron et par semaine (dans le rapport, aucune migration)

- `/rapport` : une courbe par escadron sur 12 semaines (lundi → dimanche), même échelle pour toutes ; choisir un escadron affiche sa courbe en grand avec les chiffres.
- La dernière semaine est celle de la période choisie, ou la semaine en cours si la période la contient. Vols annulés non comptés, comme dans le reste du rapport.
- Le compte suit le nom écrit sur le vol : un escadron renommé apparaît sous ses deux noms.
