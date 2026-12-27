import { useState, type FormEvent } from 'react'
import { Alerte, Button, Card, CardTitle, Input, QueryState, Skeleton } from '@/components/ui'
import { Pastille } from '@/features/salle/Pastille'
import { useAjouterEscadron, useModifierEscadron } from '@/hooks/useAdmin'
import { useEscadrons } from '@/hooks/useSalle'
import type { Escadron } from '@/services/escadrons.service'

const lireNom = (e: FormEvent<HTMLFormElement>) => String(new FormData(e.currentTarget).get('nom') ?? '')

function LigneEscadron({ e }: { e: Escadron }) {
  const modifier = useModifierEscadron()
  const [edition, setEdition] = useState(false)

  function onSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    modifier.mutate({ id: e.id, nom: lireNom(ev) }, { onSuccess: () => setEdition(false) })
  }

  return (
    <Card className="space-y-3">
      {edition ? (
        <form onSubmit={onSubmit} className="space-y-3">
          <Input name="nom" label="Nouveau nom" defaultValue={e.nom} required minLength={2} maxLength={30} autoFocus />
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" onClick={() => setEdition(false)}>
              Annuler
            </Button>
            <Button type="submit" loading={modifier.isPending}>
              Enregistrer
            </Button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex items-start justify-between gap-2">
            <h3 className="min-w-0 font-semibold break-words">{e.nom}</h3>
            <Pastille ton={e.actif ? 'vert' : 'neutre'}>{e.actif ? 'Proposé' : 'Masqué'}</Pastille>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" aria-label={`Renommer ${e.nom}`} onClick={() => setEdition(true)}>
              Renommer
            </Button>
            <Button
              variant="secondary"
              aria-label={`${e.actif ? 'Masquer' : 'Réafficher'} ${e.nom}`}
              loading={modifier.isPending}
              onClick={() => modifier.mutate({ id: e.id, actif: !e.actif })}
            >
              {e.actif ? 'Masquer' : 'Réafficher'}
            </Button>
          </div>
        </>
      )}
      {modifier.isError && <Alerte>{modifier.error.message}</Alerte>}
    </Card>
  )
}

/** Liste « Escadron » du formulaire Nouveau vol. */
export function Escadrons() {
  const escadrons = useEscadrons()
  const ajouter = useAjouterEscadron()

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    ajouter.mutate(lireNom(e), { onSuccess: () => form.reset() })
  }

  return (
    <section aria-label="Escadrons" className="space-y-4">
      <Card>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <CardTitle>Ajouter un escadron</CardTitle>
            <p className="mt-1 text-sm text-text-muted">
              Il sera proposé dans « Nouveau vol ». Renommer ou masquer un escadron ne change pas les vols déjà saisis.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <Input name="nom" label="Nom" required minLength={2} maxLength={30} autoComplete="off" />
            <Button type="submit" className="h-12" loading={ajouter.isPending}>
              Ajouter
            </Button>
          </div>
          {ajouter.isError && <Alerte>{ajouter.error.message}</Alerte>}
        </form>
      </Card>
      <QueryState
        query={escadrons}
        skeleton={
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-28 rounded-card bg-surface" />
            ))}
          </div>
        }
      >
        {(liste) => (
          <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
            {liste.map((e) => (
              <LigneEscadron key={e.id} e={e} />
            ))}
          </div>
        )}
      </QueryState>
    </section>
  )
}
