import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type Ton = 'neutre' | 'vert' | 'rouge' | 'noir'

const TONS: Record<Ton, string> = {
  neutre: 'bg-muted text-text-muted',
  noir: 'bg-brand text-brand-foreground',
  vert: 'bg-success-soft text-success',
  rouge: 'bg-danger-soft text-danger-text shadow-[inset_0_0_0_1.5px_var(--color-danger)]',
}

/** État court (Armé, Retard, Panne…) : rouge = à traiter, vert = en ordre, le mot reste toujours écrit. */
export function Pastille({ ton = 'neutre', children }: { ton?: Ton; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap',
        TONS[ton],
      )}
    >
      {children}
    </span>
  )
}
