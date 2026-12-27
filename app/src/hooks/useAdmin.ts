// Administration : réservée au rôle admin (la RLS refuse tout le reste).
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { adminService, type Categorie, type ChampsCompte, type Compte } from '@/services/admin.service'
import type { CodePoste } from '@/services/auth.service'
import { escadronsService } from '@/services/escadrons.service'
import { cles } from './useSalle'

const clesAdmin = {
  comptes: ['comptes'] as const, // même clé que le préchargement de useSalle
  invitations: ['invitations'] as const,
  historique: ['historique'] as const,
}
// Une demande d'accès doit apparaître sans recharger la page.
const VEILLE = { refetchInterval: 30_000 }

const comptes = { queryKey: clesAdmin.comptes, queryFn: adminService.comptes, ...VEILLE }
export const useComptes = () => useQuery(comptes)

/** Nombre de demandes d'accès à traiter (badge du menu) ; aucune requête pour un non-admin. */
export const useDemandesEnAttente = (admin: boolean) =>
  useQuery({ ...comptes, enabled: admin, select: (l) => l.filter((c) => c.statut === 'en_attente').length }).data ?? 0

export const useInvitations = () =>
  useQuery({ queryKey: clesAdmin.invitations, queryFn: adminService.invitations, ...VEILLE })

export const useHistorique = (categorie: Categorie, recherche: string, limite: number) =>
  useQuery({
    queryKey: [...clesAdmin.historique, categorie, recherche, limite],
    queryFn: () => adminService.historique(categorie, recherche, limite),
    placeholderData: keepPreviousData,
  })

/** Toute action d'administration écrit en main courante : journal et historique sont toujours rafraîchis. */
function useAction<V>(fn: (v: V) => Promise<void>, ...touche: (readonly string[])[]) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSettled: () =>
      Promise.all(
        [...touche, clesAdmin.historique, cles.journal].map((queryKey) => qc.invalidateQueries({ queryKey })),
      ),
  })
}

export const useModifierCompte = () =>
  useAction(
    async (v: { compte: Compte; quals?: CodePoste[]; champs: ChampsCompte }) => {
      if (v.quals) await adminService.confirmerQualifications(v.compte, v.quals)
      if (Object.keys(v.champs).length) await adminService.modifier(v.compte.id, v.champs)
    },
    clesAdmin.comptes,
    cles.moi,
    cles.postes, // désactiver un compte libère son poste
  )
export const useInviter = () => useAction(adminService.inviter, clesAdmin.invitations)
export const useBasculerInvitation = () => useAction(adminService.basculerInvitation, clesAdmin.invitations)
export const useLibererPoste = () => useAction(adminService.libererPoste, cles.postes)
export const useAjouterEscadron = () => useAction(escadronsService.ajouter, cles.escadrons)
export const useModifierEscadron = () => useAction(escadronsService.modifier, cles.escadrons)
