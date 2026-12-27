import { Alerte, Card } from '@/components/ui'
import { useMajAxe } from '@/hooks/useFeuille'
import { jourCourt } from '@/lib/temps'
import { Pastille } from '@/features/salle/Pastille'
import { echue, type Axe } from '@/services/feuille.service'

const PALIERS = Array.from({ length: 11 }, (_, i) => i * 10)

export function CarteAxe({ a, chef }: { a: Axe; chef: boolean }) {
  const maj = useMajAxe()
  const retard = a.avancement < 100 && echue(a.echeance)
  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold break-words">{a.titre}</h3>
        {retard && <Pastille ton="rouge">En retard</Pastille>}
        {a.avancement === 100 && <Pastille ton="vert">Atteint</Pastille>}
      </div>
      <p className="text-xs text-text-muted">
        {a.responsable || 'Sans responsable'}
        {a.echeance && ` · échéance ${jourCourt(a.echeance)}/${a.echeance.slice(0, 4)}`}
      </p>
      <progress
        className="h-2 w-full accent-brand"
        max={100}
        value={a.avancement}
        aria-label={`Avancement ${a.titre}`}
      />
      <div className="flex items-center justify-between gap-2">
        {chef ? (
          <select
            aria-label={`Modifier l’avancement de ${a.titre}`}
            className="h-11 rounded-control bg-muted px-3 text-sm"
            value={a.avancement}
            disabled={maj.isPending}
            onChange={(e) => maj.mutate({ id: a.id, champs: { avancement: Number(e.target.value) } })}
          >
            {PALIERS.map((p) => (
              <option key={p} value={p}>
                {p} %
              </option>
            ))}
          </select>
        ) : (
          <span className="font-mono text-sm font-bold">{a.avancement} %</span>
        )}
        {chef && (
          <button
            type="button"
            className="h-11 text-sm font-semibold underline"
            onClick={() => maj.mutate({ id: a.id, champs: { archive: true } })}
          >
            Archiver
          </button>
        )}
      </div>
      {maj.isError && <Alerte>{maj.error.message}</Alerte>}
    </Card>
  )
}
