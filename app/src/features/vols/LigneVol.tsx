import { useState } from 'react'
import { cn } from '@/lib/cn'
import type { Vol } from '@/services/vols.service'
import { Pastille } from '@/features/salle/Pastille'
import { CarteVol } from './CarteVol'
import { EtatPastille } from './EtatPastille'

const h = (heure: string | null) => (heure ? heure.slice(0, 5).replace(':', '') : '–')
const reelle = (iso: string | null) => (iso ? iso.slice(11, 16).replace(':', '') : null)

/** Un vol en une ligne ; la fiche complète (heures, historique, correction) ne se charge qu'à l'ouverture. */
export function LigneVol({ v, maintenant }: { v: Vol; maintenant: Date }) {
  const [ouvert, setOuvert] = useState(false)
  return (
    <details className="group rounded-card bg-surface" onToggle={(e) => setOuvert(e.currentTarget.open)}>
      <summary className="flex min-h-14 list-none items-center gap-3 rounded-card px-4 py-2.5 hover:bg-border-strong [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline gap-x-2 font-mono text-sm">
            <strong className={cn(v.phase === 'Annulé' && 'line-through')}>{v.indicatif}</strong>
            <span>
              {v.depart}→{v.arrivee_reelle || v.arrivee}
            </span>
          </span>
          <span className="block truncate text-xs text-text-muted">
            <span className="font-mono">
              {reelle(v.decolle_le) ?? h(v.h_dep)}–{reelle(v.atterri_le) ?? h(v.h_att)}Z
            </span>
            {' · '}
            {[v.decolle_le ? null : 'heures prévues', v.escadron, v.immatriculation].filter(Boolean).join(' · ')}
          </span>
        </span>
        <span className="flex shrink-0 flex-wrap justify-end gap-1.5">
          {v.tag && <Pastille>{v.tag}</Pastille>}
          <EtatPastille v={v} maintenant={maintenant} />
        </span>
        <span aria-hidden className="transition-transform group-open:rotate-90">
          ›
        </span>
      </summary>
      {ouvert && (
        <div className="border-t border-border sm:max-w-md">
          <CarteVol v={v} maintenant={maintenant} />
        </div>
      )}
    </details>
  )
}
