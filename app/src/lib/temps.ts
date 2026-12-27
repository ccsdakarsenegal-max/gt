/** « 1350Z » : heure UTC d'un horodatage (la salle travaille en Z). */
export function heureZ(d: string | Date = new Date()): string {
  return (typeof d === 'string' ? new Date(d) : d).toISOString().slice(11, 16).replace(':', '') + 'Z'
}

export const signature = (p: { grade: string; nom_complet: string } | null | undefined) =>
  p ? `${p.grade} ${p.nom_complet}` : '—'

/** « 42 min », « 1 h 05 », « 2 j 3 h ». */
export function duree(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  if (h < 48) return `${h} h ${String(minutes % 60).padStart(2, '0')}`
  return `${Math.floor(h / 24)} j ${h % 24} h`
}

/** Cumul d'heures de vol, toujours en heures : « 48 h 00 », jamais « 2 j ». */
export const heuresDeVol = (minutes: number) => `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`

/** « 20/12 » à partir d'une date ISO (jour UTC). */
export const jourCourt = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
