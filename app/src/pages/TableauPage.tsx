import { Link, useOutletContext } from 'react-router-dom'
import { Card, QueryState, Skeleton } from '@/components/ui'
import { usePostes, useRadios, useVols } from '@/hooks/useSalle'
import { signature } from '@/lib/temps'
import { MonPoste } from '@/features/salle/MonPoste'
import { Pastille } from '@/features/salle/Pastille'
import { etatPoste } from '@/services/postes.service'
import type { Moi } from '@/services/session.service'
import { estEnRetard } from '@/services/vols.service'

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
  to,
}: {
  label: string
  valeur: number | string
  alerte?: boolean
  to: string
}) {
  return (
    <Link to={to} className="souleve rounded-card bg-surface p-4 hover:shadow-[inset_0_0_0_1.5px_var(--color-brand)]">
      <p className="flex items-center gap-2 text-[13px] font-semibold text-text-muted">
        {alerte && <span aria-hidden className="size-2 rounded-full bg-danger" />}
        {label}
      </p>
      <p className={`mt-1 font-mono text-3xl font-bold ${alerte ? 'text-danger-text' : ''}`}>{valeur}</p>
    </Link>
  )
}

export function TableauPage() {
  const moi = useOutletContext<Moi>()
  const postes = usePostes()
  const vols = useVols()
  const radios = useRadios()
  const nbRetards = vols.data?.filter((v) => estEnRetard(v)).length ?? 0
  const nbPannes = radios.data?.filter((r) => r.etat === 'panne').length ?? 0
  const nbArmes = postes.data?.filter((p) => etatPoste(p) === 'arme').length

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-[650] tracking-[-0.02em]">Tableau de bord</h1>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Compteur label="Postes armés" valeur={nbArmes === undefined ? '–' : `${nbArmes}/6`} to="/" />
        <Compteur label="Vols du jour" valeur={vols.data?.length ?? '–'} to="/vols" />
        <Compteur label="Retards" valeur={vols.data ? nbRetards : '–'} alerte={nbRetards > 0} to="/vols" />
        <Compteur label="Radios en panne" valeur={radios.data ? nbPannes : '–'} alerte={nbPannes > 0} to="/radios" />
      </div>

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
