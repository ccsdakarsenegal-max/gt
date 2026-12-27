import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { feuilleService, type Axe, type NouvelAxe, type NouvelleNote, type Statut } from '@/services/feuille.service'

const DIRECT = { refetchInterval: 30_000, staleTime: 10_000 }

export const useAxes = () => useQuery({ queryKey: ['feuille', 'axes'], queryFn: feuilleService.axes, ...DIRECT })
export const useNotes = () => useQuery({ queryKey: ['feuille', 'notes'], queryFn: feuilleService.notes, ...DIRECT })

function useEcriture<V>(fn: (v: V) => Promise<void>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSettled: () => qc.invalidateQueries({ queryKey: ['feuille'] }) })
}

export const useCreerAxe = () => useEcriture((a: NouvelAxe) => feuilleService.creerAxe(a))
export const useCreerNote = () => useEcriture((n: NouvelleNote) => feuilleService.creerNote(n))
export const useMajAxe = () =>
  useEcriture((v: { id: string; champs: Partial<Pick<Axe, 'avancement' | 'archive'>> }) =>
    feuilleService.majAxe(v.id, v.champs),
  )
export const useMajNote = () =>
  useEcriture((v: { id: string; statut: Statut }) => feuilleService.majNote(v.id, v.statut))
