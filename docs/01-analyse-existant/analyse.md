# GT · Poste C2 — Analyse de l'existant

Date : 15/12/2026 · Version analysée : commit `2207324` (zip importé) + correctifs du 15/12/2026.

## 1. Ce que fait l'outil aujourd'hui

Tableau de bord de salle C2 (CDACO/CCS Dakar), site statique sans serveur, installable (PWA), hors ligne.

| Écran | Rôle | Remplace |
|---|---|---|
| Tableau de bord | Alertes, 5 indicateurs, état des 6 postes, vols en l'air / à venir, radios, dernières entrées | Tableau blanc / tour de salle |
| Armement | Titulaire, qualification, cahier de marche, check-list par poste (MANEX ch. 3 § 1.1–1.2), bouton Armer bloqué tant que tout n'est pas coché | Check-list papier |
| Vols du jour | Saisie, FPL, phase, retard auto (> 15 min après H/DEP), copier/coller Excel | Tableau Excel |
| Radios | 7 fréquences, état, heure du contrôle, observations | Fiche radio |
| Relève & sauvegarde | Texte de relève généré, sauvegarde JSON copier/coller | Compte rendu oral / papier |
| Feuille de route | Axes (NS 0059) avec avancement, notes avec responsable et échéance | Tableur de suivi |
| Détresse | Check-list MANEX § 1.2.2.8 (alerte SMC + assistance en vol) | Fiche réflexe papier |
| Main courante | Journal horodaté Z, 300 entrées max | Cahier main courante |

**Points forts** : très léger (≈ 57 Ko), zéro dépendance, rien ne sort du poste, logique métier fidèle au MANEX (armement verrouillé, phase Alpha calculée 07h30–17h00Z lun–ven), mode sombre adapté à une salle d'opérations, heure Z partout.

## 2. Limites structurelles (le vrai sujet)

1. **Une donnée par navigateur.** Le MC, le FC et le chef de salle voient chacun *leur* tableau de bord. Ce n'est donc pas un tableau de bord de salle mais un bloc-notes individuel. C'est la limite n°1.
2. **Pas d'identité.** N'importe qui arme n'importe quel poste ; la main courante ne dit pas *qui* a écrit. Sans valeur de preuve.
3. **Perte de données** : vider le navigateur, changer de PC ou de navigateur = tout perdu. La sauvegarde est un copier/coller manuel.
4. **Main courante tronquée à 300 entrées** et modifiable (restauration d'une sauvegarde = réécriture de l'historique).
5. **Suppression sans confirmation** (vols, notes, axes).
6. **Code public** : dépôt GitHub public + site GitHub Pages public. Les procédures, postes et fréquences sont lisibles par tous (le `noindex` évite Google, pas les curieux).

## 3. Correctifs faits le 15/12/2026

- **Faille d'échappement** : une apostrophe dans un champ (« Cne O'Neil ») coupait la valeur à « Cne O » et permettait d'injecter du code (y compris via une sauvegarde restaurée). Corrigé dans `E()` (`public/js/app.js`), vérifié dans le navigateur.
- **Dépôt GitHub** : le code était dans `gt.zip` et 5 workflows Pages se battaient (le Jekyll publiait le seul README « gt », `pages.yml` échouait faute de dossier `public/`). Code décompressé à la racine, 4 workflows parasites et le zip supprimés, seul `pages.yml` reste.

## 4. Benchmark

| Solution | Ce qu'elle fait | Pour GT |
|---|---|---|
| Papier (cahier de marche, main courante, fiches réflexes) | Référence réglementaire, valeur de preuve, signature | GT doit l'égaler (traçabilité) avant de le remplacer |
| Excel / tableur partagé | Liste des vols, suivi | Déjà couvert par l'import/export ; GT est meilleur sur les alertes |
| Strips électroniques ATC (ex. Frequentis smartStrips, systèmes intégrés des fournisseurs C2) | Strips, coordination, intégration radar/FPL | Très chers, intégrés au système d'armes. GT n'a pas vocation à les remplacer |
| Outils de relève / e-logbook (aviation civile, industrie) | Journal signé, relève structurée, multi-postes, audit | **C'est la bonne cible** : GT doit devenir un e-logbook de salle partagé |
| Messageries (WhatsApp…) | Coordination rapide | À proscrire pour des infos opérationnelles ; GT doit offrir l'alternative |

**Décision Build vs Buy** : *Build*, mais en gardant la portée d'un e-logbook de salle (pas un système C2). Les solutions du marché sont soit trop lourdes (C2 intégré), soit génériques et hébergées hors Sénégal.

## 5. Base de données recommandée

**PostgreSQL via Supabase *auto-hébergé* sur un serveur du réseau interne du CCS**, avec cache local hors ligne sur chaque poste.

Pourquoi :
- **Partage en temps réel** (Supabase Realtime) : un vol saisi par le FC apparaît chez le MC — règle la limite n°1.
- **Comptes et rôles** (Supabase Auth + RLS) : chaque poste ne modifie que ce qui le concerne ; le chef de salle voit tout.
- **Main courante en ajout seul** : table `journal` sans `UPDATE`/`DELETE` (RLS + trigger), horodatage serveur, auteur obligatoire → valeur de preuve.
- **Socle Raisu Labs** : même pile que nos autres apps (Supabase, TanStack Query, React + Vite) → pas de nouvelle compétence.

Pourquoi **auto-hébergé** et pas Supabase cloud : ce sont des données de défense. Supabase cloud n'a pas de région en Afrique ; héberger en Europe = transfert hors Sénégal (loi 2008-12, autorisation CDP) et surtout dépendance d'une salle d'opérations à Internet et à un tiers étranger. Un serveur local (Docker Supabase ou simple PostgreSQL) fonctionne même si la liaison Internet tombe.

À éviter : Firebase (hébergé par Google hors Sénégal), garder `localStorage` seul (pas de partage), SQLite seul (pas multi-postes).

Schéma de départ : `postes`, `prises_de_service` (poste, titulaire, armé_à, défaut), `controles`, `vols`, `radios_etats`, `journal` (append-only), `notes`, `axes`, `procedures_detresse` (une ligne par déclenchement), `utilisateurs` (grade, nom, qualification, rôle).

## 6. Analyse UI/UX

Captures faites en bureau (800 px) et mobile (390 px).

**Ce qui marche**
- Tableau de bord lisible d'un coup d'œil : tuiles couleur (vert armé / orange non armé / rouge défaut), chiffres en police mono, alertes en haut.
- Thème sombre par défaut adapté à une salle d'opérations ; contraste correct.
- Heure Z partout, horloges multiples, phase Alpha visible en permanence.
- Lien « Aller au contenu », focus visible, `lang="fr"` : bases d'accessibilité présentes.

**Ce qui ne va pas**

| # | Problème | Gravité | Correction proposée |
|---|---|---|---|
| 1 | Sur mobile, **« Détresse » est hors écran** dans la barre d'onglets qui défile (8 onglets, 824 px pour 390). L'écran le plus urgent est le moins accessible. | Haute | Bouton « Détresse » rouge fixe, toujours visible (en-tête bureau, bouton flottant mobile) |
| 2 | 36 cibles tactiles < 44 px (boutons, cases, sélecteurs) | Haute (tablette en salle) | Hauteur min. 44 px, cases plus grandes |
| 3 | Formulaire « Ajouter un vol » : 10 champs en vrac, H/ATT seul sur sa ligne | Moyenne | Grille 2 colonnes mobile, champs groupés (Identité / Trajet / Horaires) |
| 4 | Tableau des vols à 11 colonnes en défilement horizontal sur mobile | Moyenne | Cartes par vol sur mobile (indicatif, trajet, H/DEP, phase en grand) |
| 5 | Suppressions sans confirmation ni annulation | Moyenne | Toast « Supprimé — Annuler » |
| 6 | Aucun indicateur de *qui* est connecté / quel poste | Haute (avec la BDD) | Bandeau « Poste FC · Ltt Diop » |
| 7 | Navigation mobile en haut, loin du pouce | Basse | Barre d'onglets en bas : Tableau · Armement · Vols · Journal · Plus |
| 8 | Tout l'écran se redessine à chaque modification (perte possible de la position de défilement) | Basse | Résolu naturellement par le passage à React |
| 9 | Le cycle « Défaut » met un texte figé « signalé (détailler en main courante) » | Basse | Champ motif obligatoire |

**Conformité à l'objectif** : pour un *aide-mémoire individuel*, l'outil est conforme et bien pensé. Pour un *tableau de bord de salle partagé et traçable*, il ne l'est pas : il manque le partage, l'identité et un journal infalsifiable — tous liés à la base de données (§ 5).

## 7. Feuille de route proposée

1. **Maintenant** (fait, à pousser) : dépôt réparé, faille corrigée.
2. **Décider** : dépôt privé ? site public ou réseau interne seulement ? (voir audit juridique).
3. **V2** : repartir de `raisu-starter-admin` (React + Vite + TanStack Query + Supabase), Supabase auto-hébergé, connexion par opérateur, données partagées, main courante append-only, corrections UI 1 à 7.
4. **V3** : tablette en salle (PWA ou Capacitor), export PDF de la relève signée.
