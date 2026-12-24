import type { ReactNode } from 'react'
import { Alerte, Button, Card, ErrorState, SkeletonText } from '@/components/ui'
import { MeteoTerrains } from '@/features/salle/MeteoTerrains'
import { useAxes, useNotes } from '@/hooks/useFeuille'
import { useMaintenant } from '@/hooks/useMaintenant'
import { useJournal, usePostes, useRadios, useVols } from '@/hooks/useSalle'
import { terrainsMeteo } from '@/lib/meteo'
import { heureZ, jourCourt, signature } from '@/lib/temps'
import { preparerBriefing } from '@/services/briefing.service'
import { etatPoste } from '@/services/postes.service'
import { ETATS, etatVol, type Vol } from '@/services/vols.service'

const POSTE = { libre: 'libre', armement: 'en armement', arme: 'armé', defaut: 'DÉFAUT' } as const

function Rubrique({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <Card className="space-y-2 print:break-inside-avoid print:rounded-none print:p-0">
      <h2 className="text-sm font-bold tracking-[0.04em] uppercase">{titre}</h2>
      {children}
    </Card>
  )
}

const Neant = () => <p className="text-sm text-text-muted">Néant</p>

function ligneVol(v: Vol, maintenant: Date) {
  return (
    <li key={v.id} className="font-mono text-xs">
      {jourCourt(v.jour)} {v.h_dep.slice(0, 5).replace(':', '')}Z · {v.escadron} · <b>{v.indicatif}</b> {v.depart}→
      {v.arrivee}
      {v.tag && ` · ${v.tag}`} · {ETATS[etatVol(v, maintenant)]} · FPL {v.fpl}
    </li>
  )
}

export function BriefingPage() {
  const maintenant = useMaintenant()
  const postes = usePostes()
  const radios = useRadios()
  const vols = useVols()
  const journal = useJournal()
  const notes = useNotes()
  const axes = useAxes()
  // La feuille de route est facultative : sans la migration 010, le reste du briefing doit s'afficher.
  const requetes = [postes, radios, vols, journal]
  const sansFeuille = notes.isError || axes.isError
  const erreur = requetes.find((r) => r.isError)

  if (erreur) return <ErrorState error={erreur.error} onRetry={() => requetes.forEach((r) => r.refetch())} />
  if (!postes.data || !radios.data || !vols.data || !journal.data || notes.isPending || axes.isPending)
    return (
      <Card>
        <SkeletonText lines={10} />
      </Card>
    )

  const b = preparerBriefing(
    {
      postes: postes.data,
      radios: radios.data,
      vols: vols.data,
      journal: journal.data,
      notes: notes.data ?? [],
      axes: axes.data ?? [],
    },
    maintenant,
  )
  return (
    <div className="space-y-4 print:space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-[650] tracking-[-0.02em]">
            Briefing du {b.jour.split('-').reverse().join('/')}
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Situation à {heureZ(maintenant)} · {b.armes}/{b.postes.length} postes armés · {b.vols.length} vols ·{' '}
            {b.retards} en retard · {b.radiosPanne.length} radio(s) en panne
            {!sansFeuille && ` · ${b.notesEnRetard} action(s) en retard`}
          </p>
        </div>
        <Button className="print:hidden" onClick={() => window.print()}>
          Imprimer
        </Button>
      </div>

      <Rubrique titre="EVASAN et SAR">
        {b.prioritaires.length ? (
          <ul className="space-y-1">{b.prioritaires.map((v) => ligneVol(v, maintenant))}</ul>
        ) : (
          <Neant />
        )}
      </Rubrique>
      <Rubrique titre="Vols suivis">
        {b.vols.length ? <ul className="space-y-1">{b.vols.map((v) => ligneVol(v, maintenant))}</ul> : <Neant />}
      </Rubrique>
      <div className="print:hidden">
        <Rubrique titre="Météo (metar-taf.com)">
          <MeteoTerrains terrains={terrainsMeteo(b.vols)} />
        </Rubrique>
      </div>
      <Rubrique titre="Postes">
        <ul className="grid grid-cols-2 gap-1 text-sm">
          {b.postes.map((p) => (
            <li key={p.code}>
              <b>{p.code}</b> : {POSTE[etatPoste(p)]}
              {p.prise && ` (${signature(p.prise.titulaire)})`}
              {p.prise?.defaut_motif && ` — ${p.prise.defaut_motif}`}
            </li>
          ))}
        </ul>
      </Rubrique>
      <Rubrique titre="Radios">
        {b.radiosPanne.map((r) => (
          <p key={r.code} className="text-sm">
            <b>{r.code}</b> en panne : {r.observation}
          </p>
        ))}
        {b.radiosNonVerifiees.length > 0 && (
          <p className="text-sm">Non vérifiées : {b.radiosNonVerifiees.map((r) => r.code).join(', ')}</p>
        )}
        {!b.radiosPanne.length && !b.radiosNonVerifiees.length && <p className="text-sm">Toutes OK</p>}
      </Rubrique>
      {sansFeuille && <Alerte>Feuille de route indisponible : les actions et les axes ne sont pas repris.</Alerte>}
      <Rubrique titre="Actions à suivre">
        {sansFeuille ? (
          <p className="text-sm">Indisponible</p>
        ) : b.notes.length ? (
          <ul className="space-y-1 text-sm">
            {b.notes.map((n) => (
              <li key={n.id}>
                {n.haute && <b>[HAUTE] </b>}
                {n.texte}
                {n.responsable && ` — ${n.responsable}`}
                {n.echeance && ` (éch. ${jourCourt(n.echeance)})`}
              </li>
            ))}
          </ul>
        ) : (
          <Neant />
        )}
      </Rubrique>
      <Rubrique titre="Feuille de route">
        {sansFeuille ? (
          <p className="text-sm">Indisponible</p>
        ) : b.axes.length ? (
          <ul className="space-y-1 text-sm">
            {b.axes.map((a) => (
              <li key={a.id}>
                {a.titre} : <b>{a.avancement} %</b>
              </li>
            ))}
          </ul>
        ) : (
          <Neant />
        )}
      </Rubrique>
      <Rubrique titre="Événements importants (24 h)">
        {b.evenements.length ? (
          <ul className="space-y-1 text-sm">
            {b.evenements.map((e) => (
              <li key={e.id}>
                <span className="font-mono">{heureZ(e.horodatage)}</span> {e.texte}
              </li>
            ))}
          </ul>
        ) : (
          <Neant />
        )}
      </Rubrique>
    </div>
  )
}
