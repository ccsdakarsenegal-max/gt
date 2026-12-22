import { useState } from 'react'
import { Alerte, Button, Card, LienExterne } from '@/components/ui'
import { Pastille } from '@/features/salle/Pastille'
import { useChangerFpl } from '@/hooks/useSalle'
import { cn } from '@/lib/cn'
import { radarAvion } from '@/lib/radar'
import { duree, heureZ, jourCourt } from '@/lib/temps'
import {
  actionsPossibles,
  depassement,
  etatVol,
  FPL,
  jourUtc,
  tempsDeVol,
  type Action,
  type Vol,
} from '@/services/vols.service'
import { EtatPastille } from './EtatPastille'
import { HistoriqueVol } from './HistoriqueVol'
import { LIBELLES, PanneauAction } from './PanneauAction'

const prevue = (h: string | null) => (h ? `${h.slice(0, 5).replace(':', '')}Z` : '–')

/** Prévu et réel l'un sous l'autre, pour le départ ou l'arrivée. */
function Horaire({ titre, prevu, reel, alerte }: { titre: string; prevu: string; reel: string; alerte?: boolean }) {
  return (
    <div className="rounded-control bg-muted px-3 py-2">
      <dt className="text-xs font-semibold text-text-muted">{titre}</dt>
      <dd className="mt-0.5 font-mono text-sm">
        <span className={cn('block', alerte && 'font-bold text-danger-text')}>Prévu {prevu}</span>
        <span className="block font-bold">Réel {reel}</span>
      </dd>
    </div>
  )
}

export function CarteVol({ v, maintenant }: { v: Vol; maintenant: Date }) {
  const fpl = useChangerFpl()
  const [action, setAction] = useState<Action>()
  const [historique, setHistorique] = useState(false)
  const etat = etatVol(v, maintenant)
  const actions = actionsPossibles(v, maintenant)
  const temps = tempsDeVol(v, maintenant)
  const annule = etat === 'annule'
  const parti = etat !== 'prevu' && etat !== 'retarde' && !annule
  // L'action ouverte disparaît si un collègue a fait avancer le vol entre-temps.
  const ouverte = action && actions.includes(action) ? action : undefined
  /** Heure réelle, avec la date si ce n'est pas le jour du vol ; « inconnu » pour les vols d'avant le suivi. */
  const reelle = (iso: string | null, passe: boolean) => {
    if (!iso) return passe ? 'inconnu' : '–'
    return `${iso.slice(0, 10) === v.jour ? '' : `${jourCourt(iso)} `}${heureZ(iso)}`
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className={cn('font-mono text-lg font-bold', annule && 'line-through')}>{v.indicatif}</h2>
          <p className="truncate text-xs text-text-muted">
            {[v.immatriculation, v.escadron, v.aeronef, v.mission].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          {v.tag && <Pastille>{v.tag}</Pastille>}
          <EtatPastille v={v} maintenant={maintenant} />
        </div>
      </div>

      <div className="font-mono text-sm">
        <p>
          {v.depart} → {v.escale && v.escale !== v.arrivee_reelle && `${v.escale} → `}
          {v.arrivee_reelle ? (
            <>
              <s className="text-text-muted">{v.arrivee}</s> <strong>{v.arrivee_reelle}</strong>
            </>
          ) : (
            v.arrivee
          )}
          {v.jour !== jourUtc(maintenant) && <strong> · {jourCourt(v.jour)}</strong>}
        </p>
        {v.dep_initial && (
          <p className="mt-1 text-xs text-text-muted">
            Prévu d'abord le {jourCourt(v.dep_initial)} à {heureZ(v.dep_initial)}
            {v.retard_motif && ` · ${v.retard_motif}`}
          </p>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-2">
        <Horaire
          titre="Départ"
          prevu={prevue(v.h_dep)}
          reel={reelle(v.decolle_le, parti)}
          alerte={etat === 'retarde'}
        />
        <Horaire
          titre="Arrivée"
          prevu={prevue(v.h_att)}
          reel={reelle(v.atterri_le, etat === 'atterri')}
          alerte={depassement(v, maintenant) > 0}
        />
      </dl>
      {temps !== null && (
        <p className="text-sm">
          Temps de vol <strong className="font-mono">{duree(temps)}</strong>
          {etat === 'escale' && ` · au sol à ${v.escale} depuis ${heureZ(v.escale_le!)}`}
        </p>
      )}

      {ouverte ? (
        <PanneauAction key={ouverte} v={v} action={ouverte} onFini={() => setAction(undefined)} />
      ) : (
        actions.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            {actions.map((a, i) => (
              <Button
                key={a}
                variant={i === 0 ? 'primary' : 'secondary'}
                // Nombre impair : l'étape suivante prend toute la largeur.
                className={cn('px-2', i === 0 && actions.length % 2 === 1 && 'col-span-2')}
                onClick={() => setAction(a)}
              >
                {LIBELLES[a]}
              </Button>
            ))}
          </div>
        )
      )}

      <div className="grid grid-cols-2 gap-2">
        <label className="flex h-11 items-center gap-2 rounded-control bg-muted pl-3 text-xs font-semibold text-text-muted focus-within:shadow-[inset_0_0_0_2px_var(--color-brand)]">
          FPL
          <select
            className="h-full min-w-0 flex-1 rounded-control bg-transparent pr-2 text-sm font-semibold text-text outline-none"
            value={v.fpl}
            disabled={fpl.isPending}
            onChange={(e) => fpl.mutate({ id: v.id, fpl: e.target.value as Vol['fpl'] })}
          >
            {FPL.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <Button variant="ghost" aria-expanded={historique} onClick={() => setHistorique((o) => !o)}>
          Historique
        </Button>
        {v.immatriculation && !annule && (
          <LienExterne href={radarAvion(v.immatriculation)} className="col-span-2 bg-muted">
            Voir sur le radar
          </LienExterne>
        )}
      </div>
      {fpl.isError && <Alerte>{fpl.error.message}</Alerte>}
      {historique && <HistoriqueVol volId={v.id} />}
    </Card>
  )
}
