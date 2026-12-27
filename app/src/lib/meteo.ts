// Raccourcis vers metar-taf.com (simples liens : aucune donnée n'est lue ni reçue par l'application).
const SITE = 'https://metar-taf.com'

export const lienMetar = (oaci: string) => `${SITE}/metar/${encodeURIComponent(oaci)}`
export const lienTaf = (oaci: string) => `${SITE}/taf/${encodeURIComponent(oaci)}`

/** Terrains à consulter : GOBD (Diass) et GOOY (Yoff) d'abord, puis ceux des vols, sans doublon. */
export function terrainsMeteo(vols: { depart: string; arrivee: string; arrivee_reelle: string }[] = []) {
  const codes = vols.flatMap((v) => [v.depart, v.arrivee_reelle || v.arrivee])
  return [...new Set(['GOBD', 'GOOY', ...codes])].filter((c) => /^[A-Z]{4}$/.test(c))
}
