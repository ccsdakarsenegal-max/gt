import { cn } from '@/lib/cn'

/** Filtre à choix unique (puces) : défile sur téléphone, hauteur 44 px. */
export function Choix<T extends string>({
  nom,
  options,
  valeur,
  onChange,
}: {
  nom: string
  options: readonly (readonly [T, string])[]
  valeur: T
  onChange: (v: T) => void
}) {
  return (
    <div
      role="group"
      aria-label={nom}
      className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:mx-0 md:px-0"
    >
      {options.map(([v, l]) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === valeur}
          onClick={() => onChange(v)}
          className={cn(
            'h-11 shrink-0 rounded-control px-4 text-sm font-semibold',
            v === valeur ? 'bg-brand text-brand-foreground' : 'bg-surface text-text-soft hover:bg-border-strong',
          )}
        >
          {l}
        </button>
      ))}
    </div>
  )
}
