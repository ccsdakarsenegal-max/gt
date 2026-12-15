import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Bloc gris animé aux couleurs du design system. Donner la forme exacte via className. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      data-skeleton
      className={cn('animate-pulse motion-reduce:animate-none rounded-control bg-muted', className)}
    />
  )
}

/** Lignes de texte factices. */
export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn('space-y-2', className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn('h-3', i === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  )
}

/**
 * N'affiche ses enfants (le skeleton) qu'après `delay` ms.
 * Évite le « flash » de skeleton quand les données arrivent très vite.
 */
export function DelayedSkeleton({ children, delay = 200 }: { children: ReactNode; delay?: number }) {
  const [visible, setVisible] = useState(delay === 0)
  useEffect(() => {
    if (delay === 0) return
    const t = setTimeout(() => setVisible(true), delay)
    return () => clearTimeout(t)
  }, [delay])
  return (
    <div role="status" aria-busy="true" aria-label="Chargement">
      {visible ? children : null}
    </div>
  )
}
