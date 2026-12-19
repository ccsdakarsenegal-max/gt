import { useState, type FormEvent } from 'react'
import { Alerte, Button, Input, QueryState, SkeletonText } from '@/components/ui'
import { useCorrigerVol, useHistoriqueVol } from '@/hooks/useSalle'
import { cn } from '@/lib/cn'
import { heureZ, jourCourt, signature } from '@/lib/temps'
import { derniereAction, jourUtc, type LigneHistorique } from '@/services/vols.service'

/** Qui a fait quoi et quand sur un vol, et correction de la dernière action (clic erroné). */
export function HistoriqueVol({ volId }: { volId: string }) {
  const historique = useHistoriqueVol(volId)
  return (
    <div className="space-y-3 border-t border-border-strong pt-3">
      <QueryState
        query={historique}
        skeleton={<SkeletonText lines={3} />}
        isEmpty={(l) => l.length === 0}
        empty={<p className="text-sm text-text-muted">Vol saisi avant le suivi : voir la main courante.</p>}
      >
        {(lignes) => <Lignes lignes={lignes} />}
      </QueryState>
    </div>
  )
}

function Lignes({ lignes }: { lignes: LigneHistorique[] }) {
  const corriger = useCorrigerVol()
  // L'action affichée quand on ouvre la correction : c'est elle, et pas une plus récente, qui sera annulée.
  const [cible, setCible] = useState<LigneHistorique>()
  const derniere = derniereAction(lignes)
  const corrigees = new Set(lignes.map((l) => l.corrige_id))

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const motif = String(new FormData(e.currentTarget).get('motif') ?? '')
    corriger.mutate({ actionId: cible!.id, motif }, { onSuccess: () => setCible(undefined) })
  }

  return (
    <>
      <ol aria-label="Historique du vol" className="space-y-2">
        {lignes.map((l) => (
          <li key={l.id} className="flex gap-3 text-sm">
            <time dateTime={l.horodatage} className="w-12 shrink-0 font-mono font-semibold">
              {heureZ(l.horodatage)}
              {new Date(l.horodatage).toISOString().slice(0, 10) !== jourUtc() && (
                <span className="block text-xs font-normal text-text-muted">{jourCourt(l.horodatage)}</span>
              )}
            </time>
            <div className="min-w-0">
              <p className={cn('break-words', corrigees.has(l.id) && 'text-text-muted line-through')}>{l.texte}</p>
              <p className="text-xs text-text-muted">{signature(l.auteur)}</p>
            </div>
          </li>
        ))}
      </ol>
      {cible ? (
        <form onSubmit={onSubmit} noValidate className="space-y-3">
          <p className="text-sm">
            Annuler « {cible.texte} » ? Le vol revient à son état précédent. La correction reste dans l'historique.
          </p>
          <Input name="motif" label="Motif de la correction" defaultValue="Erreur de saisie" maxLength={200} />
          {corriger.isError && <Alerte>{corriger.error.message}</Alerte>}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" onClick={() => setCible(undefined)}>
              Retour
            </Button>
            <Button type="submit" loading={corriger.isPending}>
              Corriger
            </Button>
          </div>
        </form>
      ) : (
        derniere && (
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              corriger.reset()
              setCible(derniere)
            }}
          >
            Corriger la dernière action
          </Button>
        )
      )}
    </>
  )
}
