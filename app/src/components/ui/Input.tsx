import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'
import { MessageErreur } from './Alerte'

// Pas de bordure : fond gris, contour noir au focus ; en erreur, contour rouge + message.
const CHAMP =
  'h-12 w-full rounded-control bg-muted px-3.5 text-base text-text outline-none transition focus:bg-surface focus:shadow-[inset_0_0_0_2px_var(--color-brand)]'
const CHAMP_ERREUR = 'bg-surface shadow-[inset_0_0_0_2px_var(--color-danger)]'

type Commun = { label: string; error?: string; hint?: string }

function Champ({ id, label, error, hint, children }: Commun & { id: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-[13px] font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <MessageErreur id={`${id}-aide`}>{error}</MessageErreur>
      ) : (
        hint && (
          <span id={`${id}-aide`} className="text-xs text-text-muted">
            {hint}
          </span>
        )
      )}
    </div>
  )
}

const aria = (id: string, { error, hint }: Commun) => ({
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error || hint ? `${id}-aide` : undefined,
})

type InputProps = InputHTMLAttributes<HTMLInputElement> &
  Commun & {
    /** Bouton placé à droite dans le champ (ex. « Afficher »). */
    action?: ReactNode
  }

export function Input({ label, action, error, hint, className, id, ...rest }: InputProps) {
  const auto = useId()
  const inputId = id ?? auto
  return (
    <Champ id={inputId} label={label} error={error} hint={hint}>
      <div className="relative">
        <input
          {...rest}
          {...aria(inputId, { label, error, hint })}
          id={inputId}
          className={cn(CHAMP, error && CHAMP_ERREUR, action ? 'pr-24' : undefined, className)}
        />
        {action && <div className="absolute top-1 right-1">{action}</div>}
      </div>
    </Champ>
  )
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & Commun

export function Select({ label, error, hint, className, id, children, ...rest }: SelectProps) {
  const auto = useId()
  const selectId = id ?? auto
  return (
    <Champ id={selectId} label={label} error={error} hint={hint}>
      <select
        {...rest}
        {...aria(selectId, { label, error, hint })}
        id={selectId}
        className={cn(CHAMP, error && CHAMP_ERREUR, className)}
      >
        {children}
      </select>
    </Champ>
  )
}
