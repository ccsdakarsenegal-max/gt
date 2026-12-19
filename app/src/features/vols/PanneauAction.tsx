import { useState, type FormEvent } from 'react'
import { Alerte, Button, Input } from '@/components/ui'
import { useAgirVol } from '@/hooks/useSalle'
import { heureZ } from '@/lib/temps'
import { jourUtc, normaliserHeure, type Action, type Vol } from '@/services/vols.service'

export const LIBELLES: Record<Action, string> = {
  decoller: 'Décoller',
  retarder: 'Retarder',
  annuler: 'Annuler le vol',
  atterrir: 'Atterrir',
  escale: 'Escale',
  derouter: 'Dérouter',
  reviser: 'Réviser H/ATT',
  redecoller: 'Redécoller',
  terminer: 'Terminer ici',
}

const CONFIRMER: Record<Action, string> = {
  decoller: 'Confirmer le décollage',
  retarder: 'Retarder le vol',
  annuler: 'Oui, annuler le vol',
  atterrir: "Confirmer l'atterrissage",
  escale: "Confirmer l'escale",
  derouter: 'Dérouter le vol',
  reviser: "Enregistrer l'H/ATT",
  redecoller: 'Confirmer le redécollage',
  terminer: 'Terminer le vol ici',
}

const AVEC_HEURE_REELLE: Action[] = ['decoller', 'atterrir', 'escale', 'redecoller']
const hhmm = (h: string | null) => h?.slice(0, 5).replace(':', '') ?? ''
const OACI = { maxLength: 4, autoCapitalize: 'characters', autoComplete: 'off', spellCheck: false } as const

/** Confirmation d'une action, avec ce qu'elle demande. Par défaut, l'heure réelle est celle du serveur. */
export function PanneauAction({ v, action, onFini }: { v: Vol; action: Action; onFini: () => void }) {
  const agir = useAgirVol()
  const [autreHeure, setAutreHeure] = useState(false)
  const [erreur, setErreur] = useState<string>()

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const val = (k: string) => f.get(k)?.toString()
    let heure: string | undefined
    setErreur(undefined)
    if (autreHeure) {
      const h = normaliserHeure(val('heure') ?? '')
      if (!h || !val('date')) return setErreur('Heure réelle : date et heure HHMM (UTC).')
      heure = `${val('date')}T${h}:00Z`
    }
    const saisie = {
      heure,
      terrain: val('terrain'),
      jour: val('jour'),
      h_dep: val('h_dep'),
      h_att: val('h_att'),
      motif: val('motif'),
    }
    agir.mutate({ vol: v, action, saisie }, { onSuccess: onFini })
  }

  const message = erreur ?? agir.error?.message

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-label={`${LIBELLES[action]} : ${v.indicatif}`}
      className="space-y-3 border-t border-border-strong pt-3"
    >
      {action === 'retarder' && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Input name="jour" type="date" label="Nouvelle date (UTC)" defaultValue={v.jour} autoFocus />
            </div>
            <Input name="h_dep" label="H/DEP (Z)" inputMode="numeric" defaultValue={hhmm(v.h_dep)} />
            <Input name="h_att" label="H/ATT (Z)" inputMode="numeric" defaultValue={hhmm(v.h_att)} />
            <div className="col-span-2">
              <Input name="motif" label="Motif (facultatif)" maxLength={200} defaultValue={v.retard_motif} />
            </div>
          </div>
          {v.phase === 'À venir' && (
            <p className="text-xs text-text-muted">
              Nouvelle heure pas encore connue : laissez la date et les heures prévues, vous les changerez ensuite.
            </p>
          )}
        </>
      )}
      {action === 'annuler' && (
        <p className="text-sm">Le vol reste visible, marqué « Annulé ». Pour un report, utilisez « Retarder ».</p>
      )}
      {action === 'terminer' && (
        <p className="text-sm">
          Le vol se termine à {v.escale} (arrivé à {heureZ(v.escale_le!)}) au lieu de {v.arrivee}.
        </p>
      )}
      {action === 'escale' && <Input name="terrain" label="Terrain d'escale (OACI)" autoFocus {...OACI} />}
      {action === 'derouter' && (
        <div className="grid grid-cols-2 gap-3">
          <Input name="terrain" label="Vers (OACI)" autoFocus {...OACI} />
          <Input name="h_att" label="H/ATT (Z)" inputMode="numeric" defaultValue={hhmm(v.h_att)} />
        </div>
      )}
      {action === 'reviser' && (
        <Input name="h_att" label="Nouvelle H/ATT (Z)" inputMode="numeric" defaultValue={hhmm(v.h_att)} autoFocus />
      )}

      {AVEC_HEURE_REELLE.includes(action) && (
        <>
          <label className="flex min-h-11 items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-brand"
              checked={autreHeure}
              onChange={(e) => setAutreHeure(e.target.checked)}
            />
            <span>
              {autreHeure ? 'Heure réelle saisie (UTC)' : 'Heure réelle : maintenant. Cocher pour en saisir une autre.'}
            </span>
          </label>
          {autreHeure && (
            <div className="grid grid-cols-2 gap-3">
              <Input name="date" type="date" label="Date" defaultValue={jourUtc()} max={jourUtc()} />
              <Input name="heure" label="Heure (Z)" inputMode="numeric" defaultValue={heureZ().slice(0, 4)} autoFocus />
            </div>
          )}
        </>
      )}

      {message && <Alerte>{message}</Alerte>}
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="secondary" className="h-auto min-h-11" onClick={onFini}>
          Retour
        </Button>
        <Button
          type="submit"
          variant={action === 'annuler' ? 'danger' : 'primary'}
          loading={agir.isPending}
          className="h-auto min-h-11 px-2 py-2 leading-tight"
        >
          {CONFIRMER[action]}
        </Button>
      </div>
    </form>
  )
}
