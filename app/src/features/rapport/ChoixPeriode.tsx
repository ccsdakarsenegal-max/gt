import { Button, Input } from '@/components/ui'
import { cn } from '@/lib/cn'
import { VUES, type Vue } from '@/lib/periode'

type Props = {
  /** `null` : l'onglet `direct` est ouvert, aucune date à choisir. */
  vue: Vue | null
  /** Premier onglet hors période (« En cours » sur la page Vols). */
  direct?: { nom: string; onOuvrir: () => void }
  du: string
  au: string
  libelle: string
  onVue: (v: Vue) => void
  onDates: (d: { du?: string; au?: string }) => void
  /** Absent en période libre : pas de précédent / suivant. */
  onDecaler?: (sens: 1 | -1) => void
  onAujourdhui: () => void
}

/** Jour, semaine, mois ou dates libres. Partagé par le Rapport et l'historique des vols. */
const onglet = (actif: boolean) =>
  cn(
    'grid h-11 place-items-center rounded-[9px] text-[13px] font-semibold sm:text-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand',
    actif ? 'bg-brand text-brand-foreground' : 'hover:bg-muted',
  )

export function ChoixPeriode({ vue, direct, du, au, libelle, onVue, onDates, onDecaler, onAujourdhui }: Props) {
  return (
    <div className="space-y-3 print:hidden">
      <fieldset
        className={cn('grid gap-1 rounded-control bg-surface p-1 sm:max-w-lg', direct ? 'grid-cols-5' : 'grid-cols-4')}
      >
        <legend className="sr-only">Période affichée</legend>
        {direct && (
          <label className={onglet(vue === null)}>
            <input type="radio" name="vue" className="sr-only" checked={vue === null} onChange={direct.onOuvrir} />
            {direct.nom}
          </label>
        )}
        {(Object.keys(VUES) as Vue[]).map((v) => (
          <label key={v} className={onglet(v === vue)}>
            <input type="radio" name="vue" className="sr-only" checked={v === vue} onChange={() => onVue(v)} />
            {VUES[v]}
          </label>
        ))}
      </fieldset>
      {vue === null ? null : onDecaler ? (
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            className="w-11 bg-surface px-0"
            aria-label="Précédent"
            onClick={() => onDecaler(-1)}
          >
            ←
          </Button>
          <p aria-live="polite" className="min-w-0 flex-1 text-center text-sm font-semibold sm:flex-none sm:px-3">
            {libelle}
          </p>
          <Button
            variant="secondary"
            className="w-11 bg-surface px-0"
            aria-label="Suivant"
            onClick={() => onDecaler(1)}
          >
            →
          </Button>
          <Button variant="secondary" className="bg-surface" onClick={onAujourdhui}>
            Aujourd’hui
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <Input
            label="Du"
            type="date"
            required
            className="bg-surface"
            value={du}
            onChange={(e) => onDates({ du: e.target.value })}
          />
          <Input
            label="Au"
            type="date"
            required
            className="bg-surface"
            value={au}
            onChange={(e) => onDates({ au: e.target.value })}
          />
        </div>
      )}
    </div>
  )
}
