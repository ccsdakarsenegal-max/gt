import { describe, expect, it } from 'vitest'
import { toutLire } from '@/lib/neon'
import { bornes, decaler, decouper, douzeSemaines, erreurBornes, nbJours } from '@/lib/periode'
import { heuresDeVol } from '@/lib/temps'
import { VOL } from '@/test/vol'
import { parJour } from './vols.service'
import { parEscadron, preparerRapport, type NoteDatee } from './rapport.service'

const note = (n: Partial<NoteDatee>): NoteDatee => ({
  id: 'n',
  axe_id: null,
  texte: 'x',
  responsable: '',
  echeance: null,
  haute: false,
  statut: 'Ouverte',
  cree_le: '2026-11-01T08:00:00Z',
  maj_le: '2026-11-01T08:00:00Z',
  ...n,
})

describe('périodes', () => {
  it('la semaine va du lundi au dimanche, même à cheval sur deux années', () => {
    expect(bornes('semaine', '2026-12-27')).toEqual({ du: '2026-12-21', au: '2026-12-27' })
    expect(bornes('semaine', '2027-01-01')).toEqual({ du: '2026-12-28', au: '2027-01-03' })
  })

  it('le mois suit le calendrier (bissextile, 31 → mois plus court)', () => {
    expect(bornes('mois', '2028-02-10')).toEqual({ du: '2028-02-01', au: '2028-02-29' })
    expect(decaler('mois', '2027-01-31', 1)).toBe('2027-02-01')
    expect(decaler('mois', '2027-01-31', -1)).toBe('2026-12-01')
    expect(decaler('semaine', '2026-12-27', 1)).toBe('2027-01-03')
  })

  it('refuse les dates vides, impossibles, inversées ou trop longues', () => {
    expect(erreurBornes({ du: '', au: '2026-12-01' })).toMatch(/deux dates/)
    expect(erreurBornes({ du: '2026-02-31', au: '2026-12-01' })).toMatch(/deux dates/)
    expect(erreurBornes({ du: '2026-12-02', au: '2026-12-01' })).toMatch(/avant/)
    expect(erreurBornes({ du: '2025-01-01', au: '2026-12-01' })).toMatch(/un an/)
    expect(erreurBornes({ du: '2026-01-01', au: '2026-12-31' })).toBeNull()
  })

  it.each([
    ['2026-12-01', '2026-12-31', 'jour'],
    ['2026-10-15', '2026-12-31', 'semaine'],
    ['2026-01-10', '2026-12-31', 'mois'],
  ])('découpe %s → %s par %s, sans trou ni doublon', (du, au, pas) => {
    const d = decouper({ du, au })
    expect(d.pas).toBe(pas)
    expect(d.tranches[0]!.du).toBe(du)
    expect(d.tranches.at(-1)!.au).toBe(au)
    expect(d.tranches.reduce((s, t) => s + nbJours(t), 0)).toBe(nbJours({ du, au }))
  })
})

describe('vols par escadron', () => {
  it('douze semaines entières, arrêtées à la semaine en cours', () => {
    const mois = douzeSemaines({ du: '2026-12-01', au: '2026-12-31' }, '2026-12-22')
    expect(mois.periode).toEqual({ du: '2026-10-05', au: '2026-12-27' })
    expect(mois.semaines).toHaveLength(12)
    expect(mois.semaines.every((s) => nbJours(s) === 7)).toBe(true)
    // période passée ou à venir : c'est sa dernière semaine qui compte
    expect(douzeSemaines({ du: '2026-11-01', au: '2026-11-30' }, '2026-12-22').periode.au).toBe('2026-12-06')
    expect(douzeSemaines({ du: '2027-01-04', au: '2027-01-10' }, '2026-12-22').periode.au).toBe('2027-01-10')
  })

  it('compte par semaine, sans les annulés, avec les escadrons à zéro et les anciens noms', () => {
    const s = [
      { du: '2026-12-14', au: '2026-12-20' },
      { du: '2026-12-21', au: '2026-12-27' },
    ]
    const vol = (jour: string, escadron: string, phase: typeof VOL.phase = 'Atterri') => ({
      ...VOL,
      jour,
      escadron,
      phase,
    })
    const vols = [
      vol('2026-12-20', 'CHASSE'),
      vol('2026-12-21', 'CHASSE'),
      vol('2026-12-27', 'CHASSE'),
      vol('2026-12-27', 'CHASSE', 'Annulé'),
      vol('2026-12-22', 'ANCIEN'),
    ]
    expect(parEscadron(vols, ['CHASSE', 'BAT'], s)).toEqual([
      { nom: 'CHASSE', valeurs: [1, 2] },
      { nom: 'BAT', valeurs: [0, 0] },
      { nom: 'ANCIEN', valeurs: [0, 1] },
    ])
  })
})

describe('rapport', () => {
  const b = { du: '2026-12-14', au: '2026-12-20' }
  const vide = { vols: [], notes: [], axes: [], evenements: [], detresses: [] }
  const maintenant = new Date('2026-12-27T12:00:00Z')

  it('vols : annulés à part, temps de vol seulement si les deux heures réelles existent', () => {
    const r = preparerRapport(
      {
        ...vide,
        vols: [
          { ...VOL, phase: 'Atterri', decolle_le: '2026-12-15T14:00:00Z', atterri_le: '2026-12-15T15:30:00Z' },
          { ...VOL, phase: 'Atterri' },
          { ...VOL, phase: 'Annulé' },
        ],
      },
      b,
      maintenant,
    )
    expect([r.vols.length, r.annules, r.atterris, r.minutesDeVol, r.sansHeures]).toEqual([2, 1, 2, 90, 1])
    expect(r.tranches.map((t) => t.vols)).toEqual([0, 2, 0, 0, 0, 0, 0])
  })

  it('actions : faites selon leur clôture, échéances de la période, retards à ce jour', () => {
    const r = preparerRapport(
      {
        ...vide,
        notes: [
          note({ id: 'faite', statut: 'Faite', maj_le: '2026-12-20T23:59:00Z' }),
          note({ id: 'faite-apres', statut: 'Faite', maj_le: '2026-12-21T00:00:00Z' }),
          note({ id: 'retard', echeance: '2026-12-16', cree_le: '2026-12-14T00:00:00Z' }),
          note({ id: 'abandonnee', echeance: '2026-12-16', statut: 'Abandonnée' }),
          note({ id: 'vieux-retard', echeance: '2026-11-30' }),
        ],
      },
      b,
      maintenant,
    )
    expect(r.faites.map((n) => n.id)).toEqual(['faite'])
    expect(r.echeances.map((n) => n.id)).toEqual(['retard'])
    expect(r.enRetard.map((n) => n.id)).toEqual(['vieux-retard', 'retard'])
    expect(r.creees).toBe(1)
  })

  it('lit toutes les pages même si la Data API plafonne les réponses', async () => {
    const source = Array.from({ length: 250 }, (_, i) => i)
    const lu = await toutLire<number>(async (de, a) => ({
      data: source.slice(de, Math.min(a + 1, de + 100)),
      error: null,
    }))
    expect(lu).toEqual(source)
  })
})

describe('historique des vols', () => {
  it('cumule les heures de vol en heures, même au-delà de deux jours', () => {
    expect([0, 65, 2880].map(heuresDeVol)).toEqual(['0 h 00', '1 h 05', '48 h 00'])
  })

  it('regroupe par jour, le plus récent d’abord, puis par heure de départ', () => {
    const vol = (id: string, jour: string, h_dep: string) => ({ ...VOL, id, jour, h_dep })
    const l = parJour([
      vol('a', '2026-12-14', '09:00:00'),
      vol('b', '2026-12-15', '15:00:00'),
      vol('c', '2026-12-15', '08:00:00'),
    ])
    expect(l.map(([j, v]) => [j, v.map((x) => x.id)])).toEqual([
      ['2026-12-15', ['c', 'b']],
      ['2026-12-14', ['a']],
    ])
  })
})
