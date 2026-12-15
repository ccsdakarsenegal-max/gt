import { useEffect, useState, type FormEvent } from 'react'
import { Alerte, Button, Card, QueryState, Skeleton } from '@/components/ui'
import { useClore, useCocherDetresse, useDetresses, useOuvrirDetresse } from '@/hooks/useSalle'
import { cn } from '@/lib/cn'
import { heureZ, signature } from '@/lib/temps'
import { POINTS_A, POINTS_B, type Detresse } from '@/services/detresse.service'

const secondeZ = (d: string) => new Date(d).toISOString().slice(11, 19) + 'Z'

function Chrono({ depuis }: { depuis: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(i)
  }, [])
  const s = Math.max(0, Math.floor((now - Date.parse(depuis)) / 1000))
  const mm = String(Math.floor(s / 60)).padStart(2, '0')
  return (
    <span className="font-mono text-3xl font-bold tabular-nums">
      {mm}:{String(s % 60).padStart(2, '0')}
    </span>
  )
}

function Liste({ d, titre, prefixe, points }: { d: Detresse; titre: string; prefixe: 'A' | 'B'; points: string[] }) {
  const cocher = useCocherDetresse()
  return (
    <Card className="space-y-1">
      <h2 className="mb-2 text-base font-semibold">{titre}</h2>
      {points.map((libelle, i) => {
        const code = `${prefixe}${i + 1}`
        const fait = d.points.find((p) => p.point_code === code)
        return (
          <label
            key={code}
            className={cn(
              'flex min-h-12 cursor-pointer items-center gap-3 rounded-control px-3 py-2 text-sm',
              fait ? 'bg-success-soft' : 'bg-muted hover:bg-border-strong',
            )}
          >
            <input
              type="checkbox"
              className="size-5 accent-success"
              checked={!!fait}
              disabled={!!fait || cocher.isPending}
              onChange={() => cocher.mutate({ id: d.id, code })}
            />
            <span className="flex-1">{libelle}</span>
            {fait && (
              <span className="text-right font-mono text-xs text-success">
                {secondeZ(fait.coche_le)}
                <span className="block font-sans text-text-muted">{signature(fait.cocheur)}</span>
              </span>
            )}
          </label>
        )
      })}
      {cocher.isError && <Alerte>{cocher.error.message}</Alerte>}
    </Card>
  )
}

function EnCours({ d }: { d: Detresse }) {
  const clore = useClore()
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    clore.mutate({ id: d.id, resume: String(new FormData(e.currentTarget).get('resume') ?? '') })
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-danger p-5 text-white">
        <div>
          <p className="text-sm font-semibold opacity-90">DÉTRESSE EN COURS</p>
          <p className="text-sm">
            Ouverte à {secondeZ(d.ouverte_le)} par {signature(d.ouvreur)}
          </p>
        </div>
        <Chrono depuis={d.ouverte_le} />
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Liste d={d} titre="A · Recueil d'informations" prefixe="A" points={POINTS_A} />
        <Liste d={d} titre="B · Actions" prefixe="B" points={POINTS_B} />
      </div>
      <Card>
        <form onSubmit={onSubmit} className="space-y-3">
          <label htmlFor="resume" className="text-[13px] font-semibold">
            Résumé de clôture (obligatoire, inscrit en main courante)
          </label>
          <textarea
            id="resume"
            name="resume"
            rows={3}
            required
            minLength={3}
            maxLength={1000}
            className="w-full rounded-control bg-muted px-3.5 py-3 text-base outline-none focus:bg-surface focus:shadow-[inset_0_0_0_2px_var(--color-brand)]"
          />
          {clore.isError && <Alerte>{clore.error.message}</Alerte>}
          <Button type="submit" loading={clore.isPending} className="w-full sm:w-auto">
            Clore la détresse
          </Button>
        </form>
      </Card>
    </div>
  )
}

export function DetressePage() {
  const detresses = useDetresses()
  const ouvrir = useOuvrirDetresse()
  const [confirmer, setConfirmer] = useState(false)
  return (
    <QueryState query={detresses} skeleton={<Skeleton className="h-64 rounded-card" />}>
      {(liste) => {
        const ouverte = liste.find((d) => !d.close_le)
        if (ouverte) return <EnCours d={ouverte} />
        const closes = liste.filter((d) => d.close_le)
        return (
          <div className="space-y-5">
            <h1 className="text-2xl font-[650] tracking-[-0.02em]">Détresse</h1>
            <Card className="space-y-4">
              <p className="text-sm text-text-muted">
                Ouvre un événement horodaté visible par toute la salle. Chaque point coché est horodaté à la seconde.
              </p>
              {confirmer ? (
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="secondary" onClick={() => setConfirmer(false)}>
                    Annuler
                  </Button>
                  <Button
                    variant="danger"
                    loading={ouvrir.isPending}
                    onClick={() => ouvrir.mutate(undefined, { onSettled: () => setConfirmer(false) })}
                  >
                    Confirmer l'ouverture
                  </Button>
                </div>
              ) : (
                <Button variant="danger" className="h-14 w-full text-base font-bold" onClick={() => setConfirmer(true)}>
                  Ouvrir une détresse
                </Button>
              )}
              {ouvrir.isError && <Alerte>{ouvrir.error.message}</Alerte>}
            </Card>
            {closes.length > 0 && (
              <Card>
                <h2 className="mb-3 text-base font-semibold">Dernières détresses</h2>
                <ul className="space-y-3">
                  {closes.map((d) => (
                    <li key={d.id} className="text-sm">
                      <p className="font-mono font-semibold">
                        {d.ouverte_le.slice(0, 10)} · {heureZ(d.ouverte_le)} → {heureZ(d.close_le!)} · {d.points.length}{' '}
                        points
                      </p>
                      <p className="text-text-muted">{d.resume}</p>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        )
      }}
    </QueryState>
  )
}
