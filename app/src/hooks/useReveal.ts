import { useEffect, type DependencyList, type RefObject } from 'react'
import { animate, createScope, stagger } from 'animejs'
import { duration, ease, prefersReducedMotion } from '@/lib/motion'

/** Fait apparaître les enfants directs de l'élément ciblé (glissé + fondu, en cascade) à chaque changement de deps. */
export function useReveal(ref: RefObject<HTMLElement | null>, deps: DependencyList) {
  useEffect(() => {
    const racine = ref.current
    if (!racine || prefersReducedMotion()) return
    const scope = createScope({ root: racine }).add(() => {
      const cibles = Array.from(racine.children)
      if (cibles.length)
        animate(cibles, { opacity: [0, 1], y: [10, 0], duration: duration.base, delay: stagger(50), ease: ease.out })
    })
    return () => scope.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
