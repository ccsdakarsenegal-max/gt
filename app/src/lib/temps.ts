/** « 1350Z » : heure UTC d'un horodatage (la salle travaille en Z). */
export function heureZ(d: string | Date = new Date()): string {
  return (typeof d === 'string' ? new Date(d) : d).toISOString().slice(11, 16).replace(':', '') + 'Z'
}

export const signature = (p: { grade: string; nom_complet: string } | null | undefined) =>
  p ? `${p.grade} ${p.nom_complet}` : '—'
