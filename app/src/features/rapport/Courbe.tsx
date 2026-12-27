type Point = { cle: string; nom: string; court: string; valeur: number }

/** Une série dans le temps. `max` est commun à toutes les courbes d'un même écran pour rester comparables. */
export function Courbe({ points, max, grande = false }: { points: Point[]; max: number; grande?: boolean }) {
  const x = (i: number) => ((i + 0.5) / points.length) * 100
  const y = (v: number) => 100 - (v / Math.max(1, max)) * 100
  // Dans un creux, le chiffre passe sous le point : au-dessus, la ligne le traverserait.
  const creux = (i: number) => {
    const v = points[i]!.valeur
    return y(v) < 80 && v < (points[i - 1]?.valeur ?? Infinity) && v < (points[i + 1]?.valeur ?? Infinity)
  }
  const pas = Math.ceil(points.length / (grande ? 6 : 3))
  return (
    <div aria-hidden>
      <div className={`relative mt-6 border-b border-border-strong ${grande ? 'h-40' : 'h-16'}`}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          <polyline
            points={points.map((p, i) => `${x(i)},${y(p.valeur)}`).join(' ')}
            fill="none"
            stroke="var(--color-brand)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div className="absolute inset-0 flex">
          {points.map((p, i) => (
            <div key={p.cle} className="group relative flex-1">
              <span
                className={`absolute left-1/2 size-2.5 -translate-1/2 rounded-full bg-brand ring-2 ring-surface print:[print-color-adjust:exact] ${
                  grande || i === points.length - 1 ? '' : 'opacity-0 group-hover:opacity-100'
                }`}
                style={{ top: `${y(p.valeur)}%` }}
              />
              {grande && (
                <span
                  className={`absolute left-1/2 -translate-x-1/2 text-xs font-semibold tabular-nums group-hover:opacity-0 ${creux(i) ? 'translate-y-2' : '-translate-y-6'}`}
                  style={{ top: `${y(p.valeur)}%` }}
                >
                  {p.valeur}
                </span>
              )}
              <span
                className={`pointer-events-none absolute -top-6 z-10 hidden rounded-control bg-brand px-2 py-1 text-xs whitespace-nowrap text-brand-foreground group-hover:block ${
                  i < points.length / 2 ? 'left-0' : 'right-0'
                }`}
              >
                {p.nom} : {p.valeur}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-1 flex">
        {points.map((p, i) => (
          <span
            key={p.cle}
            className="flex min-w-0 flex-1 justify-center text-[11px] whitespace-nowrap text-text-muted"
          >
            {(points.length - 1 - i) % pas === 0 && p.court}
          </span>
        ))}
      </div>
    </div>
  )
}
