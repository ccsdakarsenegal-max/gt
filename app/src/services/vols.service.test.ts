import { describe, expect, it } from 'vitest'
import { estEnRetard, normaliserHeure, validerVol } from './vols.service'

describe('vols', () => {
  const v = { jour: '2026-12-15', h_dep: '13:50:00', phase: 'À venir' as const }
  it('retard 15 min après H/DEP seulement si toujours « À venir »', () => {
    expect(estEnRetard(v, new Date('2026-12-15T14:05:00Z'))).toBe(false)
    expect(estEnRetard(v, new Date('2026-12-15T14:05:01Z'))).toBe(true)
    expect(estEnRetard({ ...v, phase: 'Décollé' }, new Date('2026-12-15T18:00:00Z'))).toBe(false)
    expect(estEnRetard({ ...v, phase: 'Retardé' }, new Date('2026-12-15T10:00:00Z'))).toBe(true)
  })
  it('heures', () => {
    expect(normaliserHeure('1350')).toBe('13:50')
    expect(normaliserHeure('13:50Z')).toBe('13:50')
    expect(normaliserHeure('2460')).toBeNull()
  })
  it('validation', () => {
    const ok = {
      escadron: 'CHASSE',
      tag: '',
      indicatif: 'SNAF12',
      immatriculation: '6V-ONE',
      aeronef: '',
      mission: '',
      depart: 'GOOY',
      arrivee: 'GOGS',
      h_dep: '1350',
      h_att: '1520',
    }
    expect(validerVol(ok)).toEqual({})
    expect(Object.keys(validerVol({ ...ok, depart: 'GOO', h_dep: 'x', immatriculation: '' }))).toEqual([
      'depart',
      'immatriculation',
      'h_dep',
    ])
  })
})
