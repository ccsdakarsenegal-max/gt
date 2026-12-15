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
- Techniquement : le matricule devient l'identifiant Supabase `matricule@gt.local` (jamais affiché ni utilisé pour écrire).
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

## 11. Points à valider par Sam

1. Connexion par **matricule** (et non e-mail) — OK ?
2. Inscription libre + validation par l'admin — OK, ou comptes créés uniquement par l'admin ?
3. Supabase gratuit (Europe) pour le développement et le pilote, auto-hébergé pour la production — OK ?
4. Rôle « Chef de salle » distinct de l'opérateur — correspond au fonctionnement réel de la salle ?
