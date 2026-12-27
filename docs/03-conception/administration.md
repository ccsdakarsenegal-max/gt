# Administration : règles et mot de passe oublié

Date : 19/12/2026 · Code : `app/src/pages/AdminPage.tsx`, `app/src/features/admin/` · Base : `app/db/migrations/009_administration.sql`

## 1. Ce que l'administrateur peut faire

| Section | Actions | Garde-fou dans la base |
|---|---|---|
| Vue d'ensemble | Demandes en attente (badge rouge dans le menu), comptes actifs, postes tenus | Lecture réservée aux comptes actifs / à l'admin |
| Comptes | Rechercher, filtrer, activer, refuser, désactiver, réactiver ; corriger grade, nom, unité ; confirmer, retirer ou ajouter une qualification ; rôle | Jamais son propre rôle ni statut ; jamais le matricule (c'est l'identifiant de connexion) |
| Invitations | Créer, annuler, renouveler | Admin seulement ; 7 jours ; usage unique ; jamais le rôle admin ; refus si le matricule a déjà un compte |
| Postes | Libérer un poste resté pris, motif obligatoire | Un admin ne peut ni armer ni mettre en défaut le poste d'un autre |
| Escadrons (migration 011) | Ajouter, renommer, masquer ou réafficher un escadron de la liste « Nouveau vol » | Admin seulement ; pas de suppression ; pas de doublon ; toujours au moins un escadron proposé ; les vols déjà saisis gardent leur nom d'escadron |
| Historique | Actions ci-dessus, par type et par recherche | Lu dans la main courante, entrées « auto » seulement (personne ne peut les imiter) |

- Chaque action écrit en main courante. Le matricule d'une **invitation** y est masqué (2 derniers caractères) : toute la salle lit la main courante, et le matricule suffit pour utiliser l'invitation.
- Désactiver un compte libère automatiquement le poste qu'il tient.
- Faille de la migration 006 corrigée : une personne invitée pouvait s'ajouter plus tard une qualification aussitôt confirmée. Seules celles déclarées dans les 10 minutes de l'inscription sont confirmées.

## 2. Mise en service (accord de Sam requis)

1. Appliquer `009_administration.sql` sur Neon, en une transaction. Elle ne supprime rien. Elle échoue sans rien changer si deux fiches existantes ont le même matricule à la casse près : régler ce doublon d'abord.
2. Neon > Data API > rafraîchir le cache de schéma (nouvelles colonnes).
3. Ensuite seulement, fusionner la PR : le merge met le site en ligne. Dans l'ordre inverse, Invitations et « Libérer » afficheraient une erreur.

Les invitations déjà créées et non utilisées expirent 7 jours après l'étape 1 (renouvelables dans l'écran).

## 3. Mot de passe oublié : pas faisable proprement sans serveur

| Piste | Pourquoi non |
|---|---|
| Lien ou code de réinitialisation par e-mail (Neon Auth) | Les adresses `<matricule>@cidolfus.local` n'existent pas : le message n'arrive nulle part |
| `admin.setUserPassword` (Neon Auth, rôle admin) | L'administrateur choisit le mot de passe : exclu. Ce rôle permet aussi d'ouvrir une session au nom d'un autre, ce qui fausserait la main courante |
| Intercepter le lien (webhook `send.magic_link` ou `send.otp`) | Demande une adresse HTTPS côté serveur ; GitHub Pages ne sert que des fichiers |
| Fonction SQL qui modifie les tables de Neon Auth | Contourne le service d'authentification et peut casser à chaque mise à jour |

**Option recommandée : une Neon Function** (région Francfort, la même que la base ; incluse dans l'offre gratuite avec des quotas).

1. La personne saisit son matricule sur « Mot de passe oublié » ; son navigateur garde un secret de demande.
2. Neon Auth envoie le lien à la fonction (webhook signé), qui le conserve sans le montrer à personne.
3. L'administrateur voit la demande, vérifie l'identité de vive voix et l'autorise (tracé en main courante). Il ne voit ni lien, ni mot de passe.
4. La personne, sur le **même** navigateur, choisit son nouveau mot de passe. Ses autres sessions sont fermées.

À trancher avant de construire : accepter un premier composant serveur. La même fonction pourrait aussi refuser les inscriptions sans demande ni invitation (`user.before_create`).

**En attendant**, il n'y a pas de solution dans l'app : un mot de passe connu se change dans « Mon poste », un mot de passe oublié reste bloquant.

Sources : [plugin Admin](https://neon.com/docs/auth/guides/plugins/admin), [webhooks](https://neon.com/docs/auth/guides/webhooks), [Neon Functions](https://neon.com/docs/functions), [offres](https://neon.com/docs/introduction/plans).
