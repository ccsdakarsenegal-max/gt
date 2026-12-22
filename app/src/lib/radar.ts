// Raccourcis vers Flightradar24 (simples liens : aucune donnée n'est lue ni reçue par l'application).
const SITE = 'https://www.flightradar24.com'

/** Carte du ciel centrée sur Dakar (GOBD). */
export const RADAR_DAKAR = `${SITE}/14.67,-17.07/7`

/** Fiche de l'appareil, d'après son immatriculation. */
export const radarAvion = (immatriculation: string) =>
  `${SITE}/data/aircraft/${encodeURIComponent(immatriculation.replace(/\s+/g, '').toLowerCase())}`
