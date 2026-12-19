import { useState, type FormEvent } from 'react'
import { Alerte, Button, Card, Input, QueryState, Skeleton } from '@/components/ui'
import { Pastille } from '@/features/salle/Pastille'
import { useLibererPoste } from '@/hooks/useAdmin'
import { usePostes } from '@/hooks/useSalle'
import { heureZ, signature } from '@/lib/temps'
import { priseOubliee } from '@/services/admin.service'
import type { Poste } from '@/services/postes.service'

function LignePoste({ p, moiId }: { p: Poste; moiId: string }) {
  const liberer = useLibererPoste()
  const [ouvert, setOuvert] = useState(false)
  const prise = p.prise

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const motif = String(new FormData(e.currentTarget).get('motif') ?? '')
    liberer.mutate({ priseId: prise!.id, motif }, { onSuccess: () => setOuvert(false) })
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">
            <span className="font-mono text-base">{p.code}</span> · {p.libelle}
          </h3>
          <p className="mt-0.5 text-sm text-text-muted">
            {prise
              ? `${signature(prise.titulaire)} · depuis le ${new Date(prise.debut).toISOString().slice(0, 10)} à ${heureZ(prise.debut)}`
              : 'Personne'}
          </p>
        </div>
        {!prise ? (
          <Pastille>Libre</Pastille>
        ) : priseOubliee(prise.debut) ? (
          <Pastille ton="rouge">Plus de 12 h</Pastille>
        ) : (
          <Pastille ton="vert">Tenu</Pastille>
        )}
      </div>
      {liberer.isError && <Alerte>{liberer.error.message}</Alerte>}
      {prise?.profil_id === moiId && (
        <p className="text-xs text-text-muted">C'est votre poste : quittez-le depuis « Mon poste ».</p>
      )}
      {prise && prise.profil_id !== moiId && !ouvert && (
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => setOuvert(true)}
          aria-label={`Libérer le poste ${p.code}`}
        >
          Libérer le poste
        </Button>
      )}
      {prise && ouvert && (
        <form onSubmit={onSubmit} className="space-y-3">
          <Input
            name="motif"
            label="Motif (obligatoire, inscrit en main courante)"
            required
            minLength={3}
            maxLength={300}
            autoFocus
          />
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" onClick={() => setOuvert(false)}>
              Annuler
            </Button>
            <Button type="submit" variant="danger" loading={liberer.isPending}>
              Libérer {p.code}
            </Button>
          </div>
        </form>
      )}
    </Card>
  )
}

export function PostesTenus({ moiId }: { moiId: string }) {
  const postes = usePostes()
  return (
    <section aria-label="Postes" className="space-y-4">
      <p className="text-sm text-text-muted">
        Libérez un poste resté pris par erreur. Prévenez d'abord son titulaire : il devra reprendre le poste et refaire
        sa check-list.
      </p>
      <QueryState
        query={postes}
        skeleton={
          <div className="grid gap-3 md:grid-cols-2">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-28 rounded-card bg-surface" />
            ))}
          </div>
        }
      >
        {(liste) => (
          <div className="grid items-start gap-3 md:grid-cols-2">
            {liste.map((p) => (
              <LignePoste key={`${p.code}-${p.prise?.id}`} p={p} moiId={moiId} />
            ))}
          </div>
        )}
      </QueryState>
    </section>
  )
}
