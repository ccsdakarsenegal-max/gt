import { useMutation } from '@tanstack/react-query'
import { authService, type DemandeAcces, type Identifiants } from '@/services/auth.service'

export const useConnexion = () => useMutation({ mutationFn: (id: Identifiants) => authService.connexion(id) })

export const useDemandeAcces = () => useMutation({ mutationFn: (d: DemandeAcces) => authService.demanderAcces(d) })
