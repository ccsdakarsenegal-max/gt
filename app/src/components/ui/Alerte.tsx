import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Pastille « ! » : marque une erreur sans dépendre de la couleur. */
function IconeAlerte({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden
      className="shrink-0"
    >
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 7.5v5.5M12 16.5h.01" />
    </svg>
  )
}

/** Message d'erreur sous un champ. */
export function MessageErreur({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <span id={id} className="flex items-start gap-1.5 text-[13px] leading-[18px] font-semibold text-danger-text">
      <span className="mt-px">
        <IconeAlerte size={15} />
      </span>
      {children}
    </span>
  )
}

/** Encadré rouge pour une erreur de formulaire (mot de passe refusé, compte existant…). */
export function Alerte({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      role="alert"
      className={cn(
        'flex items-center gap-2.5 rounded-control bg-danger-soft px-4 py-3.5 text-sm font-semibold text-danger-text shadow-[inset_0_0_0_1.5px_var(--color-danger)]',
        className,
      )}
    >
      <IconeAlerte size={18} />
      {children}
    </p>
  )
}
