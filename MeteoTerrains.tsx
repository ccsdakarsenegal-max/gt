import { LienExterne } from '@/components/ui'
import { lienMetar, lienTaf } from '@/lib/meteo'

export function MeteoTerrains({ terrains }: { terrains: string[] }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {terrains.map((t) => (
        <li key={t} className="flex items-center gap-2">
          <span className="w-14 font-mono text-sm font-bold">{t}</span>
          <LienExterne href={lienMetar(t)} className="bg-muted">
            METAR <span className="sr-only">{t}</span>
          </LienExterne>
          <LienExterne href={lienTaf(t)} className="bg-muted">
            TAF <span className="sr-only">{t}</span>
          </LienExterne>
        </li>
      ))}
    </ul>
  )
}
