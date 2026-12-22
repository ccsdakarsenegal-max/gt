import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Lien en forme de bouton secondaire, ouvert dans un nouvel onglet sans transmettre l'adresse de l'application. */
export function LienExterne({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex h-11 items-center justify-center gap-2 rounded-control px-4 text-sm font-medium transition hover:bg-border-strong',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
        className,
      )}
    >
      {children}
      <span aria-hidden>↗</span>
      <span className="sr-only">(nouvel onglet)</span>
    </a>
  )
}
