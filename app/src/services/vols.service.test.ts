import { describe, expect, it } from 'vitest'
import { VOL } from '@/test/vol'
import {
  actionsPossibles,
  champsAction,
  compterEtats,
  depassement,
  estEnRetard,
  etatVol,
  normaliserHeure,
  tempsDeVol,
  trierVols,
  validerVol,
} from './vols.service'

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
      jour: '2026-12-15',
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

describe('suivi', () => {
  const t = (iso: string) => new Date(iso)
  const enVol = { ...VOL, phase: 'Décollé' as const, decolle_le: '2026-12-15T14:00:00Z' }
  const escale = { ...enVol, escale: 'GOSS', escale_le: '2026-12-15T14:40:00Z' }

  it('compteurs : chaque vol dans un seul état', () => {
    const n = compterEtats(
      [
        VOL,
        { ...VOL, phase: 'Retardé', jour: '2026-12-16' },
        enVol,
        { ...enVol, phase: 'Dérouté' },
        escale,
        { ...VOL, phase: 'Atterri' },
        { ...VOL, phase: 'Annulé' },
      ],
      t('2026-12-15T13:00:00Z'),
    )
    expect(n).toEqual({ prevu: 1, retarde: 1, 'en-l-air': 2, escale: 1, atterri: 1, annule: 1 })
  })

  it('un vol prévu passe seul en retard, et le reste après minuit', () => {
    expect(etatVol(VOL, t('2026-12-15T14:00:00Z'))).toBe('prevu')
    expect(etatVol(VOL, t('2026-12-15T14:06:00Z'))).toBe('retarde')
    expect(etatVol(VOL, t('2026-12-16T00:01:00Z'))).toBe('retarde')
  })

  it('H/ATT dépassée, y compris quand l’arrivée est après minuit', () => {
    expect(depassement(enVol, t('2026-12-15T15:20:00Z'))).toBe(0)
    expect(depassement(enVol, t('2026-12-15T15:32:00Z'))).toBe(12)
    const nuit = { ...enVol, h_dep: '23:30:00', h_att: '01:10:00', decolle_le: '2026-12-15T23:30:00Z' }
    expect(depassement(nuit, t('2026-12-15T23:59:00Z'))).toBe(0)
    expect(tempsDeVol(nuit, t('2026-12-16T00:30:00Z'))).toBe(60)
    expect(depassement(nuit, t('2026-12-16T01:15:00Z'))).toBe(5)
    expect(depassement({ ...enVol, phase: 'Atterri' }, t('2026-12-15T18:00:00Z'))).toBe(0)
  })

  it('temps de vol : figé en escale, temps au sol déduit, inconnu sans heure réelle', () => {
    expect(tempsDeVol(escale, t('2026-12-15T15:30:00Z'))).toBe(40)
    const reparti = { ...escale, reparti_le: '2026-12-15T15:00:00Z', escales_s: 1200 }
    expect(tempsDeVol(reparti, t('2026-12-15T15:30:00Z'))).toBe(70)
    expect(tempsDeVol({ ...enVol, decolle_le: null })).toBeNull()
  })

  it('actions selon l’état', () => {
    const a = (v: typeof VOL) => actionsPossibles(v, t('2026-12-15T13:00:00Z'))
    expect(a(VOL)).toEqual(['decoller', 'retarder', 'annuler'])
    expect(a(enVol)[0]).toBe('atterrir')
    expect(a({ ...enVol, phase: 'Dérouté' })).not.toContain('derouter')
    expect(a(escale)).toEqual(['redecoller', 'terminer'])
    expect(a({ ...VOL, phase: 'Atterri' })).toEqual([])
  })

  it('champs envoyés : heure du serveur par défaut, report au lendemain, saisies refusées', () => {
    expect(champsAction(VOL, 'decoller')).toEqual({ phase: 'Décollé' })
    expect(champsAction(VOL, 'retarder', { jour: '2026-12-16', h_dep: '0800', h_att: '0930' })).toEqual({
      phase: 'Retardé',
      jour: '2026-12-16',
      h_dep: '08:00',
      h_att: '09:30',
      retard_motif: '',
    })
    expect(champsAction(enVol, 'escale', { terrain: 'goss' })).toEqual({ escale: 'GOSS', escale_le: 'now' })
    expect(() => champsAction(enVol, 'escale', { terrain: 'GO' })).toThrow('OACI')
    expect(() => champsAction(enVol, 'reviser', { h_att: '1520' })).toThrow('pas changé')
  })

  it('tri : vols actifs par départ, terminés à la fin', () => {
    const l = trierVols([
      { ...VOL, id: 'fini', phase: 'Atterri', h_dep: '08:00:00' },
      { ...VOL, id: 'demain', jour: '2026-12-16', h_dep: '07:00:00' },
      { ...VOL, id: 'jour' },
    ])
    expect(l.map((v) => v.id)).toEqual(['jour', 'demain', 'fini'])
  })
})
