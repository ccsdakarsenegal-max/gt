import { animate, stagger } from 'animejs'

// Charte de mouvement Raisu Labs (anime.js v4 uniquement).
export const duration = { fast: 200, base: 400, slow: 700 } as const
export const ease = { out: 'outQuad', inOut: 'inOutQuad', spring: 'outBack' } as const

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Apparition douce d'une liste d'éléments (cartes, lignes). */
export function revealList(targets: Element[]) {
  if (prefersReducedMotion() || targets.length === 0) return
  return animate(targets, {
    opacity: [0, 1],
    y: [12, 0],
    duration: duration.base,
    delay: stagger(40),
    ease: ease.out,
  })
}
