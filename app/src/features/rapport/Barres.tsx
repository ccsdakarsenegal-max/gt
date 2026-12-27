import { Card } from '@/components/ui'

type Barre = { cle: string; court: string; nom: string; valeur: number }

/** Une seule série, une seule couleur. Valeurs au survol, et au clavier dans le tableau « Voir les chiffres ». */
export function Barres({ titre, barres }: { titre: string; barres: Barre[] }) {
  const max = Math.max(1, ...barres.map((b) => b.valeur))
  const total = barres.reduce((s, b) => s + b.valeur, 0)
  const etiquettes = barres.length <= 12
  const pas = Math.ceil(barres.length / 7)
  return (
    <Card className="space-y-3 print:break-inside-avoid print:p-0">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">{titre}</h2>
        <span className="text-xs text-text-muted">max. {total ? max : 0}</span>
      </div>
      <div aria-hidden>
        <div className="flex h-32 items-end gap-0.5 border-b border-border-strong pt-5">
          {barres.map((b) => (
            <div key={b.cle} className="group relative flex h-full min-w-0 flex-1 items-end justify-center">
              <div
                className="relative w-full max-w-6 rounded-t-[4px] bg-brand group-hover:bg-text-soft print:[print-color-adjust:exact]"
                style={{ height: `${(b.valeur / max) * 100}%` }}
              >
                {etiquettes && b.valeur > 0 && (
                  <span className="absolute inset-x-0 -top-5 text-center text-xs font-semibold tabular-nums">
                    {b.valeur}
                  </span>
                )}
              </div>
              <span className="pointer-events-none absolute -top-5 z-10 hidden rounded-control bg-brand px-2 py-1 text-xs whitespace-nowrap text-brand-foreground group-hover:block group-first:left-0 group-last:right-0">
                {b.nom} : {b.valeur}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-0.5">
          {barres.map((b, i) => (
            <span
              key={b.cle}
              className="flex min-w-0 flex-1 justify-center text-[11px] whitespace-nowrap text-text-muted tabular-nums"
            >
              {i % pas === 0 && b.court}
            </span>
          ))}
        </div>
      </div>
      <details className="text-sm print:hidden">
        <summary className="py-2 text-xs font-semibold underline">Voir les chiffres</summary>
        <table className="w-full max-w-xs tabular-nums">
          <caption className="sr-only">{titre}</caption>
          <tbody>
            {barres.map((b) => (
              <tr key={b.cle}>
                <th scope="row" className="py-1 text-left font-normal">
                  {b.nom}
                </th>
                <td className="text-right font-semibold">{b.valeur}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Card>
  )
}
