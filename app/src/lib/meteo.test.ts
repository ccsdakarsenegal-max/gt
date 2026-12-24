import { describe, expect, it } from 'vitest'
import { lienMetar, lienTaf, terrainsMeteo } from './meteo'

describe('liens météo', () => {
  it('construit les adresses METAR et TAF', () => {
    expect(lienMetar('GOBD')).toBe('https://metar-taf.com/metar/GOBD')
    expect(lienTaf('GOOY')).toBe('https://metar-taf.com/taf/GOOY')
  })

  it('liste les terrains sans doublon, avec le déroutement, sans code invalide', () => {
    const vols = [
      { depart: 'GOOY', arrivee: 'GOTT', arrivee_reelle: '' },
      { depart: 'GOBD', arrivee: 'GOGS', arrivee_reelle: 'GOSS' },
      { depart: 'ZONE 1', arrivee: 'GOTT', arrivee_reelle: '' },
    ]
    expect(terrainsMeteo(vols)).toEqual(['GOBD', 'GOOY', 'GOTT', 'GOSS'])
  })
})
