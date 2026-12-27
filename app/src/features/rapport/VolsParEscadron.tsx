import { useState } from 'react'
import { Card, QueryState, Select, Skeleton } from '@/components/ui'
import { useEscadrons, useVolsPeriode } from '@/hooks/useSalle'
import { douzeSemaines, type Bornes } from '@/lib/periode'
import { jourCourt } from '@/lib/temps'
import { escadronsProposes } from '@/services/escadrons.service'
import { parEscadron } from '@/services/rapport.service'
import { Courbe } from './Courbe'

const ecart = (n: number) =>
  n === 0 ? 'stable' : `${n > 0 ? '+' : '−'}${Math.abs(n)} / semaine d’avant`

/** Vols de chaque escadron, semaine par semaine, sur les 12 semaines qui finissent avec la période choisie. */
export function VolsParEscadron({ dates, maintenant }: { dates: Bornes; maintenant: Date }) {
  const aujourdhui = maintenant.toISOString().slice(0, 10)
  const { periode, semaines } = douzeSemaines(dates, aujourdhui)
  const vols = useVolsPeriode(periode)
  const proposes = escadronsProposes(useEscadrons().data)
  const [choix, setChoix] = useState('')
  const derniere = semaines.at(-1)!
  const nomSemaine = (s: Bornes) => `${jourCourt(s.du)} au ${jourCourt(s.au)}`

  return (
    <section aria-labelledby="titre-escadrons" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="titre-escadrons" className="text-base font-semibold">
            Vols par escadron et par semaine
          </h2>
          <p className="text-sm text-text-muted">
            Semaine du {nomSemaine(derniere)}
            {derniere.au >= aujourdhui && derniere.du <= aujourdhui && ' (en cours)'}, et les 11 précédentes. Vols
            annulés non comptés.
          </p>
        </div>
      </div>
      <QueryState
        query={vols}
        skeleton={
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-44 rounded-card bg-surface" />
            ))}
          </div>
        }
      >
        {(liste) => {
          const tous = parEscadron(liste, proposes, semaines)
          // Un escadron choisi puis absent des données (autre période) : on revient à la vue d'ensemble.
          const seul = tous.find((e) => e.nom === choix)
          const vus = seul ? [seul] : tous
          const max = Math.max(...vus.flatMap((e) => e.valeurs))
          return (
            <>
              <div className="print:hidden sm:max-w-xs">
                <Select
                  className="bg-surface"
                  label="Escadron"
                  value={seul ? choix : ''}
                  onChange={(e) => setChoix(e.target.value)}
                >
                  <option value="">Tous les escadrons</option>
                  {tous.map((e) => (
                    <option key={e.nom} value={e.nom}>
                      {e.nom} ({e.valeurs.at(-1)})
                    </option>
                  ))}
                </Select>
              </div>
              <div className={seul ? '' : 'grid grid-cols-2 gap-3 xl:grid-cols-4'}>
                {vus.map((e) => {
                  const n = e.valeurs.at(-1)!
                  return (
                    <Card key={e.nom} className="p-4 print:break-inside-avoid print:p-0">
                      <h3 className="text-sm font-semibold break-words">{e.nom}</h3>
                      <p className="mt-1">
                        <b className="text-2xl font-[650] tabular-nums">{n}</b>
                        <span className="ml-1.5 text-xs text-text-muted">vol{n > 1 && 's'}</span>
                        <span className="block text-xs text-text-muted">{ecart(n - e.valeurs.at(-2)!)}</span>
                      </p>
                      <Courbe
                        grande={!!seul}
                        max={max}
                        points={semaines.map((s, i) => ({
                          cle: s.du,
                          court: s.court,
                          nom: nomSemaine(s),
                          valeur: e.valeurs[i]!,
                        }))}
                      />
                    </Card>
                  )
                })}
              </div>
              <details className="text-sm print:hidden">
                <summary className="py-2 text-xs font-semibold underline">Voir les chiffres</summary>
                <div
                  className="overflow-x-auto rounded-card bg-surface p-4"
                  tabIndex={0}
                  role="region"
                  aria-label="Tableau des vols par escadron"
                >
                  <table className="tabular-nums">
                    <caption className="sr-only">Nombre de vols par escadron, par semaine (date du lundi)</caption>
                    <thead>
                      <tr>
                        <th scope="col" className="pr-4 text-left">
                          Escadron
                        </th>
                        {semaines.map((s) => (
                          <th key={s.du} scope="col" className="px-2 text-right text-xs font-normal text-text-muted">
                            {s.court}
                          </th>
                        ))}
                        <th scope="col" className="pl-3 text-right">
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {vus.map((e) => (
                        <tr key={e.nom}>
                          <th scope="row" className="py-1 pr-4 text-left font-normal whitespace-nowrap">
                            {e.nom}
                          </th>
                          {e.valeurs.map((v, i) => (
                            <td key={semaines[i]!.du} className="px-2 text-right">
                              {v}
                            </td>
                          ))}
                          <td className="pl-3 text-right font-semibold">{e.valeurs.reduce((a, v) => a + v, 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </>
          )
        }}
      </QueryState>
    </section>
  )
}
