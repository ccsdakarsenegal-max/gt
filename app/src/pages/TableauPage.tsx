import { Link, useOutletContext } from 'react-router-dom'
import { Alerte, Card, LienExterne, QueryState, Skeleton } from '@/components/ui'
import { useMaintenant } from '@/hooks/useMaintenant'
import { usePostes, useRadios, useVols } from '@/hooks/useSalle'
import { RADAR_DAKAR } from '@/lib/radar'
import { terrainsMeteo } from '@/lib/meteo'
import { jourCourt, signature } from '@/lib/temps'
import { MeteoTerrains } from '@/features/salle/MeteoTerrains'
import { MonPoste } from '@/features/salle/MonPoste'
import { Pastille } from '@/features/salle/Pastille'
import { EtatPastille } from '@/features/vols/EtatPastille'
import { etatPoste } from '@/services/postes.service'
import type { Moi } from '@/services/session.service'
import {
  compterEtats,
  depassement,
  ETATS as ETATS_VOL,
  etatVol,
  jourUtc,
  type EtatVol,
  type Vol,
} from '@/services/vols.service'

const ETATS = {
  libre: ['Libre', 'neutre'],
  armement: ['Check-list', 'noir'],
  arme: ['Armé', 'vert'],
  defaut: ['Défaut', 'rouge'],
} as const

function Compteur({
  label,
  valeur,
  alerte,
  note,
  to,
}: {
  label: string
  valeur: number | string
  alerte?: boolean
  /** Précision à traiter, en rouge sous le chiffre. */
  note?: string
  to: string
}) {
  return (
    <Link to={to} className="souleve rounded-card bg-surface p-4 hover:shadow-[inset_0_0_0_1.5px_var(--color-brand)]">
      <p className="flex items-center gap-2 text-[13px] font-semibold text-text-muted">
        {alerte && <span aria-hidden className="size-2 rounded-full bg-danger" />}
        {label}
      </p>
      <p className={`mt-1 font-mono text-3xl font-bold ${alerte ? 'text-danger-text' : ''}`}>{valeur}</p>
      {note && <p className="mt-1 text-xs font-semibold text-danger-text">{note}</p>}
    </Link>
  )
}

const MAX_ACTIFS = 6
const RANG: Partial<Record<EtatVol, number>> = { 'en-l-air': 0, escale: 0, retarde: 1, prevu: 2 }

/** Vols en l'air et en escale, puis retards et prochains départs (maquette du tableau de bord). */
function VolsActifs({ vols, maintenant }: { vols: Vol[]; maintenant: Date }) {
  const actifs = vols
    .map((v) => ({ v, etat: etatVol(v, maintenant) }))
    .filter((x) => x.etat in RANG)
    .sort((a, b) => RANG[a.etat]! - RANG[b.etat]!)
    .slice(0, MAX_ACTIFS)
  if (!actifs.length) return null
  return (
    <Card className="px-0 pt-4 pb-1">
      <h3 className="px-4 pb-1 text-sm font-semibold sm:px-5">En l'air et prochains départs</h3>
      <ul>
        {actifs.map(({ v, etat }) => (
          <li key={v.id} className="shadow-[0_1px_0_var(--color-border)] last:shadow-none">
            <Link
              to={`/vols?etat=${etat}`}
              className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5 hover:bg-muted sm:px-5"
            >
              <span className="min-w-0 font-mono text-sm">
                <strong className="block">{v.indicatif}</strong>
                <span className="block text-xs text-text-muted">
                  {v.depart} → {v.arrivee_reelle || v.arrivee} ·{' '}
                  {v.jour !== jourUtc(maintenant) && `${jourCourt(v.jour)} `}
                  {v.h_dep.slice(0, 5).replace(':', '')}Z
                </span>
              </span>
              <span className="flex flex-wrap justify-end gap-1.5">
                <EtatPastille v={v} maintenant={maintenant} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export function TableauPage() {
  const moi = useOutletContext<Moi>()
  const postes = usePostes()
  const vols = useVols()
  const radios = useRadios()
  const maintenant = useMaintenant()
  const nbVols = vols.data && compterEtats(vols.data, maintenant)
  const nbDepasses = vols.data?.filter((v) => depassement(v, maintenant) > 0).length ?? 0
  const nbPannes = radios.data?.filter((r) => r.etat === 'panne').length ?? 0
  const nbArmes = postes.data?.filter((p) => etatPoste(p) === 'arme').length

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-[650] tracking-[-0.02em]">Tableau de bord</h1>
      {/* Sur téléphone, ces écrans ne sont pas dans la barre du bas. */}
      <div className="flex flex-wrap gap-x-4 text-sm font-semibold underline md:hidden">
        <Link to="/briefing" className="py-2">
          Briefing du jour
        </Link>
        <Link to="/feuille" className="py-2">
          Feuille de route
        </Link>
        <Link to="/rapport" className="py-2">
          Rapport
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Compteur label="Postes armés" valeur={nbArmes === undefined ? '–' : `${nbArmes}/6`} to="/" />
        <Compteur label="Radios en panne" valeur={radios.data ? nbPannes : '–'} alerte={nbPannes > 0} to="/radios" />
      </div>

      <section aria-labelledby="titre-vols" className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="titre-vols" className="text-base font-semibold">
            Vols
          </h2>
          <Link to="/vols" className="py-2 text-sm font-semibold underline">
            Tout voir{vols.data && ` (${vols.data.length})`}
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {(Object.keys(ETATS_VOL) as EtatVol[]).map((e) => (
            <Compteur
              key={e}
              label={ETATS_VOL[e]}
              valeur={nbVols ? nbVols[e] : '–'}
              alerte={e === 'retarde' && !!nbVols?.retarde}
              note={e === 'en-l-air' && nbDepasses ? `dont ${nbDepasses} après l'H/ATT` : undefined}
              to={`/vols?etat=${e}`}
            />
          ))}
        </div>
        {vols.isError && <Alerte>{vols.error.message}</Alerte>}
        {vols.data && <VolsActifs vols={vols.data} maintenant={maintenant} />}
        <LienExterne href={RADAR_DAKAR} className="w-full bg-surface sm:w-auto">
          Radar autour de Dakar
        </LienExterne>
        <Card className="space-y-3">
          <h2 className="text-base font-semibold">Météo (metar-taf.com)</h2>
          <MeteoTerrains terrains={terrainsMeteo(vols.data)} />
        </Card>
      </section>

      <QueryState
        query={postes}
        skeleton={
          <div className="grid gap-5 md:grid-cols-2">
            <Skeleton className="h-64 rounded-card" />
            <Skeleton className="h-64 rounded-card" />
          </div>
        }
      >
        {(liste) => (
          <div className="grid items-start gap-5 md:grid-cols-2">
            <MonPoste moi={moi} postes={liste} />
            <Card>
              <h2 className="mb-3 text-base font-semibold">Postes de la salle</h2>
              <ul className="grid grid-cols-2 gap-2">
                {liste.map((p) => {
                  const [mot, ton] = ETATS[etatPoste(p)]
                  return (
                    <li key={p.code} className="rounded-control bg-muted p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold">{p.code}</span>
                        <Pastille ton={ton}>{mot}</Pastille>
                      </div>
                      <p className="mt-1.5 truncate text-xs text-text-muted">
                        {p.prise ? signature(p.prise.titulaire) : p.libelle}
                      </p>
                      {p.prise?.defaut_motif && (
                        <p className="mt-1 text-xs font-semibold text-danger-text">{p.prise.defaut_motif}</p>
                      )}
                    </li>
                  )
                })}
              </ul>
            </Card>
          </div>
        )}
      </QueryState>
    </div>
  )
}
