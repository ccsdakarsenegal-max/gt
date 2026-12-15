import { cn } from '@/lib/cn'

/** Spinner : uniquement pour une ACTION en cours (envoi, upload). Pour du contenu : Skeleton. */
export function Loader({ className, label = 'Chargement' }: { className?: string; label?: string }) {
  return (
    <span role="status" aria-label={label} className={cn('inline-flex', className)}>
      <span className="size-4 animate-spin motion-reduce:animate-none rounded-full border-2 border-current border-t-transparent" />
    </span>
  )
}
