import { useEffect, useState } from 'react'

/** Heure courante rafraîchie : retards et temps de vol avancent même si les données ne changent pas. */
export function useMaintenant(intervalle = 15_000) {
  const [d, setD] = useState(() => new Date())
  useEffect(() => {
    const i = setInterval(() => setD(new Date()), intervalle)
    return () => clearInterval(i)
  }, [intervalle])
  return d
}
