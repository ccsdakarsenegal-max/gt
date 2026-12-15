import { useMutation, useQueryClient } from '@tanstack/react-query'
import { authService, type ChangementMdp, type DemandeAcces, type Identifiants } from '@/services/auth.service'

export function useConnexion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: Identifiants) => authService.connexion(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['moi'] }),
  })
}

export const useDemandeAcces = () => useMutation({ mutationFn: (d: DemandeAcces) => authService.demanderAcces(d) })

export const useChangerMotDePasse = () =>
  useMutation({ mutationFn: (c: ChangementMdp) => authService.changerMotDePasse(c) })
