// Icônes de la maquette (trait 1.8, currentColor).
import type { ReactNode } from 'react'

function I({ children, taille = 18, joint = false }: { children: ReactNode; taille?: number; joint?: boolean }) {
  return (
    <svg
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin={joint ? 'round' : undefined}
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export const ICONES = {
  tableau: (t?: number) => (
    <I taille={t}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </I>
  ),
  poste: (t?: number) => (
    <I taille={t} joint>
      <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />
      <path d="M8.5 12l2.5 2.5 4.5-5" />
    </I>
  ),
  vols: (t?: number) => (
    <I taille={t} joint>
      <path d="M22 2L11 13" />
      <path d="M22 2l-7 20-4-9-9-4z" />
    </I>
  ),
  radios: (t?: number) => (
    <I taille={t}>
      <circle cx="12" cy="12" r="2" />
      <path d="M16.2 7.8a6 6 0 010 8.4M7.8 16.2a6 6 0 010-8.4M19 5a10 10 0 010 14M5 19A10 10 0 015 5" />
    </I>
  ),
  journal: (t?: number) => (
    <I taille={t}>
      <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />
    </I>
  ),
  releve: (t?: number) => (
    <I taille={t} joint>
      <path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
    </I>
  ),
  comptes: (t?: number) => (
    <I taille={t} joint>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 010 7M18.5 14.8c1.6.8 2.7 2.6 3 5.2" />
    </I>
  ),
}
