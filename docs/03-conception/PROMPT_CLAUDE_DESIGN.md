# Prompt Claude Design — GT v2 (Poste C2)

**Mode d'emploi** : ouvrir Claude Design dans Claude, joindre les 3 images de `docs/03-conception/maquettes/captures/` (`tableau-de-bord-bureau.png`, `mobile-1-acces.png`, `mobile-2-salle.png`) comme **base de structure**, puis coller le texte ci-dessous.

---

## Contexte

Application web interne « GT · Poste C2 » pour la salle de contrôle de défense aérienne CDACO / CCS Dakar. Des opérateurs militaires (postes MC, FC, AC, TPO, ASO, SMO) l'utilisent pendant leur vacation sur PC de salle et sur tablette/téléphone. Elle remplace le cahier papier : armement des postes, vols du jour, main courante, procédure de détresse, relève de service.

Les images jointes sont des **maquettes filaires** : garde **la structure, les écrans et les textes**, mais refais entièrement le visuel. Elles sont trop brouillonnes, surtout les **bordures** : trop de cadres, des contours de poids différents (1 px, 2 px, pointillés, double contour sur les indicateurs), des cartes dans des cartes.

## Direction artistique (obligatoire)

- **Noir et blanc uniquement.** Aucune couleur, aucun dégradé. Gris neutres autorisés pour la hiérarchie (texte secondaire, fonds, séparateurs).
- Ton **administratif, sobre, net, fluide** : outil de travail officiel, pas une app grand public. Référence d'esprit : Linear, Vercel dashboard, documents administratifs suisses.
- **Bordures** : une seule règle partout. Un seul poids de trait (1 px, gris clair). Séparer d'abord par **l'espace et les fonds** (blanc sur gris très clair), et n'utiliser un trait que lorsque c'est indispensable. Jamais de carte dans une carte. Jamais de double contour.
- Les **états** se lisent sans couleur et toujours avec un **texte** :
  - Armé / OK / Fait → plein noir, texte blanc
  - Non armé / non vérifié / à venir → contour gris, texte gris
  - Défaut / panne / retard → motif hachuré (ou noir + icône d'alerte), texte explicite
- Typographie : police système (pas de Google Fonts) ; chiffres et heures en chasse fixe (monospace) ; toutes les heures en UTC avec le suffixe Z (ex. 14:32Z).
- Coins légèrement arrondis, cohérents. Ombres quasi absentes.
- Accessibilité : contraste AA minimum, cibles tactiles de 44 px sur mobile, focus clavier visible.

## Contraintes mobile (prioritaires, ~390 px)

- Barre d'onglets **en bas** : Tableau · Poste · Vols · Journal · Relève.
- Bouton **DÉTRESSE** toujours visible en haut à droite, sur tous les écrans connectés.
- En-tête compact : logo « GT », heure UTC, pastille de phase (Phase Alpha).
- Indicateurs en grille 2 colonnes ; postes en carrousel horizontal ; tableaux transformés en cartes empilées.
- Bureau (1280 px) : menu latéral à gauche à la place de la barre du bas, plus 2 horloges supplémentaires (Paris, Récife), nom et poste de l'utilisateur en haut à droite.

## Écrans à produire (mobile 390 px + bureau 1280 px)

1. **Connexion** — logo GT + « GT · Poste C2 / CDACO / CCS Dakar » ; titre « Connexion » ; « Accès réservé au personnel de la salle C2. » ; champs Matricule, Mot de passe (bouton Afficher) ; bouton « Se connecter » ; bouton secondaire « Demander un accès » ; « Mot de passe oublié : contactez l'administrateur de la salle. »
2. **Demander un accès** — Matricule, Grade (liste : Sgt… Col), Nom complet, Unité (pré-rempli « CDACO / CCS Dakar »), Qualifications (6 cases MC FC AC TPO ASO SMO, « Confirmées par l'administrateur à l'activation »), Mot de passe (10 caractères minimum) ; bouton « Envoyer la demande ».
3. **Demande envoyée** — « Le compte Ltt Diop · 123456 attend la validation de l'administrateur. » ; 3 étapes : Demande reçue (14:32Z, fait) → Vérification par l'administrateur (en cours) → Accès à GT (à venir) ; « Retour à la connexion ».
4. **Prise de service** — « Choisissez votre poste pour cette vacation. Un poste = une seule personne. » ; 6 tuiles : MC occupé (Cne Ndiaye), FC libre (sélectionné), AC libre, TPO non qualifié, ASO non qualifié, SMO occupé (Adj Faye) ; bouton « Prendre le poste FC ».
5. **Armement du poste** — « Mon poste · FC · Contrôleur En-Route-Interception », « Ltt Diop · pris à 14:28Z », état Non armé ; check-list 4/6 avec barre de progression ; points cochés horodatés (Qualification FC valide, Inscrit au cahier de marche 14:29Z, Journal de bord FC ouvert 14:29Z, Cabine(s) armée(s) 14:30Z, Assistant contrôleur en place, Rappel 3 vols simultanés) ; « Référence : MANEX CDACO, ch. 3, § 1.1 et 1.2 » ; boutons Armer le poste (désactivé tant que tout n'est pas coché), Signaler un défaut (ouvre une fenêtre avec motif obligatoire), Libérer le poste.
6. **Tableau de bord** — bandeau d'alerte « 3 postes non armés en phase Alpha » ; 5 indicateurs (Postes armés 2/6, Vols en l'air 2, À venir 3, Retards 1, Radios en panne 1) ; 6 postes (MC armé 07:12Z Cne Ndiaye, FC non armé Ltt Diop 4/6, AC libre, TPO armé 07:40Z Sgt-chef Sarr, ASO défaut « Écran 2 hors service » Sgt Ba, SMO non armé Adj Faye) ; vols en l'air et prochains départs (SNAF12, SNAF07 EVASAN, SNAF21 en retard, SNAF03) ; radios (VHF1, VHF1D, VHF2 panne, VHF3, UHF1 OK ; UHF2, UHF3 non vérifiées) ; 3 dernières entrées de main courante.
   → **Propose 2 variantes (A et B)** de cet écran.
7. **Vols du jour** — sélecteur de date, bouton « Ajouter un vol », filtres Tous 6 / À venir 3 / En l'air 2 / Atterris 1 ; colonnes Indicatif, Escadron, Aéronef, Mission, Trajet, H/DEP, H/ATT, FPL (Reçu/Vérifié/Clos), Phase ; un vol en retard mis en évidence ; formulaire d'ajout en 2 groupes (Identité : escadron, type, indicatif, aéronef, mission ; Trajet et horaires : départ, arrivée, H/DEP, H/ATT).
8. **Main courante** — zone « Nouvelle entrée » + case Important + bouton Inscrire ; filtres Tout / Important / Mes entrées ; liste horodatée (heure Z, texte, auteur et poste ou « Automatique », étiquettes Important / Rectificatif, bouton « Rectifier ») ; mention « Aucune entrée ne peut être modifiée ni supprimée ».
9. **Détresse en cours** — bandeau plein noir : « Détresse en cours », aéronef « SNAF12 · A-29 », chronomètre 00:11:24, « Ouverte à 14:21:07Z par Ltt Diop · FC » ; deux check-lists horodatées à la seconde : a) Alerte immédiate au SMC (11 points, 5 cochés), b) Assistance en vol (15 points, 2 cochés) ; clôture avec résumé obligatoire et bouton « Clôturer et inscrire en main courante ». C'est l'écran le plus critique : lisibilité maximale sous stress.
10. **Relève de service** — « Générée par Cne Ndiaye (chef de salle) à 14:45Z », bouton Régénérer ; compte rendu texte (postes, radios, vols du jour, points à suivre, événements importants) ; signatures : Sortant Cne Ndiaye (signé 14:46Z), Entrant Cne Mbaye (bouton « Prendre connaissance »).

## Livrables attendus

- Les 10 écrans en mobile et bureau, avec 2 variantes A / B pour le Tableau de bord.
- Une planche « système » : couleurs (noirs/gris), typographie, boutons (principal, secondaire, discret, désactivé), champs, pastilles d'état (plein / contour / hachuré), cartes, tableau, barre d'onglets.
