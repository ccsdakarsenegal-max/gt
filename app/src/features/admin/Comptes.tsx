import { useState } from 'react'
import { EmptyState, Input, QueryState, Skeleton } from '@/components/ui'
import { useComptes } from '@/hooks/useAdmin'
import { filtrerComptes } from '@/services/admin.service'
import type { StatutCompte } from '@/services/auth.service'
import { CarteCompte } from './CarteCompte'
import { Choix } from './Choix'

export type FiltreStatut = StatutCompte | 'tous'
const LIBELLES: [FiltreStatut, string][] = [
  ['tous', 'Tous'],
  ['en_attente', 'En attente'],
  ['actif', 'Actifs'],
  ['desactive', 'Désactivés'],
]
const ORDRE: StatutCompte[] = ['en_attente', 'actif', 'desactive']

export function Comptes({
  moiId,
  statut,
  onStatut,
}: {
  moiId: string
  statut: FiltreStatut
  onStatut: (s: FiltreStatut) => void
}) {
  const comptes = useComptes()
  const [recherche, setRecherche] = useState('')
  const compter = (s: FiltreStatut) => filtrerComptes(comptes.data ?? [], s, '').length

  return (
    <section aria-label="Comptes" className="space-y-4">
      <p className="text-sm text-text-muted">
        Vérifiez l'identité avant d'activer. Seules les qualifications confirmées permettent d'armer un poste.
      </p>
      <Input
        label="Rechercher"
        type="search"
        placeholder="Nom, matricule, unité"
        className="bg-surface"
        value={recherche}
        onChange={(e) => setRecherche(e.target.value)}
      />
      <Choix
        nom="Statut"
        options={LIBELLES.map(([v, l]) => [v, comptes.data ? `${l} (${compter(v)})` : l] as const)}
        valeur={statut}
        onChange={onStatut}
      />
      <QueryState
        query={comptes}
        skeleton={
          <div className="grid gap-3 md:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-36 rounded-card bg-surface" />
            ))}
          </div>
        }
      >
        {(liste) => {
          const visibles = filtrerComptes(liste, statut, recherche).sort(
            (a, b) => ORDRE.indexOf(a.statut) - ORDRE.indexOf(b.statut),
          )
          if (!visibles.length) return <EmptyState title="Aucun compte ne correspond" />
          return (
            <div className="grid items-start gap-3 md:grid-cols-2">
              {visibles.map((c) => (
                <CarteCompte key={`${c.id}-${c.statut}`} c={c} soi={c.id === moiId} />
              ))}
            </div>
          )
        }}
      </QueryState>
    </section>
  )
}
