import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { adminService, type Compte } from '@/services/admin.service'
import type { CodePoste, StatutCompte } from '@/services/auth.service'
import { detresseService } from '@/services/detresse.service'
import { releveService } from '@/services/releve.service'
import { journalService } from '@/services/journal.service'
import { postesService } from '@/services/postes.service'
import { radiosService, type EtatRadio } from '@/services/radios.service'
import { sessionService, type Role } from '@/services/session.service'
import { volsService, type Action, type NouveauVol, type Saisie, type Vol } from '@/services/vols.service'

// ponytail: rafraîchissement toutes les 10 s pour le partage en direct ; passer au temps réel si besoin.
const DIRECT = { refetchInterval: 10_000, staleTime: 5_000 }

export const cles = {
  moi: ['moi'] as const,
  postes: ['postes'] as const,
  journal: ['journal'] as const,
  vols: ['vols'] as const,
  radios: ['radios'] as const,
}

export const useMoi = () => useQuery({ queryKey: cles.moi, queryFn: sessionService.moi, staleTime: 60_000, retry: 0 })
export const usePostes = () => useQuery({ queryKey: cles.postes, queryFn: postesService.lister, ...DIRECT })
export const useJournal = () => useQuery({ queryKey: cles.journal, queryFn: () => journalService.lister(), ...DIRECT })
export const useVols = () => useQuery({ queryKey: cles.vols, queryFn: () => volsService.suivis(), ...DIRECT })
export const useRadios = () => useQuery({ queryKey: cles.radios, queryFn: radiosService.lister, ...DIRECT })

/** Une écriture rafraîchit ce qu'elle touche + la main courante (entrées automatiques). */
function useEcriture<V>(fn: (v: V) => Promise<void>, ...touche: (readonly string[])[]) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSettled: () => [...touche, cles.journal].forEach((k) => qc.invalidateQueries({ queryKey: k })),
  })
}

export const usePrendrePoste = () => useEcriture((code: string) => postesService.prendre(code), cles.postes, cles.moi)
export const useCocher = () =>
  useEcriture(
    (v: { priseId: string; controleId: number }) => postesService.cocher(v.priseId, v.controleId),
    cles.postes,
  )
export const useArmer = () => useEcriture((priseId: string) => postesService.armer(priseId), cles.postes)
export const useDefaut = () =>
  useEcriture((v: { priseId: string; motif: string }) => postesService.signalerDefaut(v.priseId, v.motif), cles.postes)
export const useQuitterPoste = () => useEcriture((priseId: string) => postesService.quitter(priseId), cles.postes)

export const useEcrireJournal = () =>
  useEcriture((v: { texte: string; important: boolean }) => journalService.ecrire(v.texte, v.important))
export const useCreerVol = () => useEcriture((v: NouveauVol) => volsService.creer(v), cles.vols)
export const useAgirVol = () =>
  useEcriture(
    (v: { vol: Vol; action: Action; saisie?: Saisie }) => volsService.agir(v.vol, v.action, v.saisie),
    cles.vols,
  )
export const useChangerFpl = () =>
  useEcriture((v: { id: string; fpl: Vol['fpl'] }) => volsService.changerFpl(v.id, v.fpl), cles.vols)
export const useCorrigerVol = () =>
  useEcriture((v: { actionId: number; motif: string }) => volsService.corriger(v.actionId, v.motif), cles.vols)
// Sous la clé « vols » : toute écriture sur un vol rafraîchit aussi son historique ouvert.
export const useHistoriqueVol = (id: string) =>
  useQuery({ queryKey: [...cles.vols, id], queryFn: () => volsService.historique(id), ...DIRECT })
export const useMajRadio = () =>
  useEcriture(
    (v: { code: string; etat: EtatRadio; observation: string }) =>
      radiosService.mettreAJour(v.code, v.etat, v.observation),
    cles.radios,
  )

export function useDeconnexion() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: sessionService.deconnexion, onSettled: () => qc.clear() })
}

export const useComptes = () => useQuery({ queryKey: ['comptes'], queryFn: adminService.comptes })

export function useValiderCompte() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: {
      compte: Compte
      quals: CodePoste[]
      champs: Partial<{ statut: StatutCompte; role: Role }>
    }) => {
      await adminService.confirmerQualifications(v.compte, v.quals)
      if (Object.keys(v.champs).length) await adminService.modifier(v.compte.id, v.champs)
    },
    onSettled: () => [['comptes'], cles.journal, cles.moi].forEach((k) => qc.invalidateQueries({ queryKey: k })),
  })
}

export const useDetresses = () => useQuery({ queryKey: ['detresses'], queryFn: detresseService.recentes, ...DIRECT })
export const useOuvrirDetresse = () => useEcriture(() => detresseService.ouvrir(), ['detresses'])
export const useCocherDetresse = () =>
  useEcriture((v: { id: string; code: string }) => detresseService.cocher(v.id, v.code), ['detresses'])
export const useClore = () =>
  useEcriture((v: { id: string; resume: string }) => detresseService.clore(v.id, v.resume), ['detresses'])

export const useReleves = () => useQuery({ queryKey: ['releves'], queryFn: releveService.recentes, ...DIRECT })
export const useSignerReleve = () =>
  useEcriture((contenu: string) => releveService.signer(contenu), ['releves'], cles.postes)
export const usePrendreConnaissance = () =>
  useEcriture((id: string) => releveService.prendreConnaissance(id), ['releves'])

/** Précharge les données d'un écran au survol (ou focus) de son lien. */
export function usePrefetch() {
  const qc = useQueryClient()
  const parEcran: Record<string, Parameters<typeof qc.prefetchQuery>[0]> = {
    '/': { queryKey: cles.postes, queryFn: postesService.lister },
    '/poste': { queryKey: cles.postes, queryFn: postesService.lister },
    '/vols': { queryKey: cles.vols, queryFn: () => volsService.suivis() },
    '/radios': { queryKey: cles.radios, queryFn: radiosService.lister },
    '/journal': { queryKey: cles.journal, queryFn: () => journalService.lister() },
    '/releve': { queryKey: ['releves'], queryFn: releveService.recentes },
    '/admin': { queryKey: ['comptes'], queryFn: adminService.comptes },
    '/detresse': { queryKey: ['detresses'], queryFn: detresseService.recentes },
  }
  return (ecran: string) => {
    const q = parEcran[ecran]
    if (q) void qc.prefetchQuery({ ...q, staleTime: 10_000 })
  }
}
