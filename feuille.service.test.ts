import { describe, expect, it } from 'vitest'
import { VOL } from '@/test/vol'
import { preparerBriefing } from './briefing.service'
import { echue, trierNotes, type Note } from './feuille.service'

const MAINTENANT = new Date('2026-12-15T18:00:00Z')
const note = (n: Partial<Note>): Note => ({
  id: n.texte ?? 'x',
  axe_id: null,
  texte: 'x',
  responsable: '',
  echeance: null,
  haute: false,
  statut: 'Ouverte',
  ...n,
})

describe('feuille de route', () => {
  it('une échéance n’est dépassée que le lendemain', () => {
    expect(echue('2026-12-15', MAINTENANT)).toBe(false)
    expect(echue('2026-12-14', MAINTENANT)).toBe(true)
    expect(echue(null, MAINTENANT)).toBe(false)
  })

  it('trie : en retard, priorité haute, le reste, closes', () => {
    const t = trierNotes(
      [
        note({ texte: 'close', statut: 'Faite', echeance: '2026-12-01' }),
        note({ texte: 'simple' }),
        note({ texte: 'haute', haute: true }),
        note({ texte: 'retard', echeance: '2026-12-10' }),
      ],
      MAINTENANT,
    )
    expect(t.map((n) => n.texte)).toEqual(['retard', 'haute', 'simple', 'close'])
  })

  it('briefing : EVASAN en tête, vols annulés, notes closes et vieux événements écartés', () => {
    const b = preparerBriefing(
      {
        postes: [],
        radios: [{ code: 'VHF1', etat: 'panne', observation: 'Souffle', controle_le: null, controleur: null }],
        vols: [VOL, { ...VOL, indicatif: 'EVA1', tag: 'EVASAN' }, { ...VOL, indicatif: 'ANN', phase: 'Annulé' }],
        journal: ['2026-12-15T10:00:00Z', '2026-12-14T10:00:00Z'].map((horodatage, id) => ({
          id,
          horodatage,
          type: 'auto' as const,
          texte: horodatage,
          important: true,
          auteur: null,
        })),
        notes: [note({ texte: 'retard', echeance: '2026-12-10' }), note({ texte: 'close', statut: 'Faite' })],
        axes: [],
      },
      MAINTENANT,
    )
    expect(b.prioritaires.map((v) => v.indicatif)).toEqual(['EVA1'])
    expect(b.vols).toHaveLength(2)
    expect(b.radiosPanne).toHaveLength(1)
    expect(b.notes.map((n) => n.texte)).toEqual(['retard'])
    expect(b.notesEnRetard).toBe(1)
    expect(b.evenements).toHaveLength(1)
  })
})
