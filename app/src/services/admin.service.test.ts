import { describe, expect, it } from 'vitest'
import {
  ecartQualifications,
  etatInvitation,
  filtrerComptes,
  priseOubliee,
  type Compte,
  type Invitation,
} from './admin.service'

const compte = (c: Partial<Compte>): Compte => ({
  id: '1',
  matricule: 'M1',
  grade: 'Ltt',
  nom_complet: 'Aïssatou Diop',
  unite: 'CCS Dakar',
  role: 'operateur',
  statut: 'actif',
  cree_le: '2026-12-15T10:00:00Z',
  qualifications: [],
  ...c,
})

describe('administration', () => {
  it('recherche sans accents, par mots, et filtre par statut', () => {
    const liste = [compte({}), compte({ id: '2', matricule: 'X9', nom_complet: 'Fall', statut: 'en_attente' })]
    const ids = (s: 'tous' | 'actif' | 'en_attente', r: string) => filtrerComptes(liste, s, r).map((c) => c.id)
    expect(ids('tous', ' aissatou  dakar')).toEqual(['1'])
    expect(ids('tous', 'x9')).toEqual(['2'])
    expect(ids('en_attente', '')).toEqual(['2'])
    expect(ids('actif', 'fall')).toEqual([])
  })

  it('n’écrit que les qualifications qui changent', () => {
    const c = compte({
      qualifications: [
        { poste: 'MC', confirmee: true },
        { poste: 'FC', confirmee: false },
        { poste: 'AC', confirmee: true },
        { poste: 'TPO', confirmee: false },
      ],
    })
    expect(ecartQualifications(c, ['MC', 'FC', 'SMO'])).toEqual({
      ajouter: ['SMO'],
      confirmer: ['FC'],
      retirer: ['AC'],
    })
  })

  it('état d’une invitation : utilisée > annulée > expirée > en attente', () => {
    const i = { expire_le: '2026-12-20T00:00:00Z', utilisee_le: null, annulee_le: null } as Invitation
    expect(etatInvitation(i, new Date('2026-12-19T00:00:00Z'))).toBe('attente')
    expect(etatInvitation(i, new Date('2026-12-20T00:00:00Z'))).toBe('expiree')
    expect(etatInvitation({ ...i, annulee_le: 'x' }, new Date('2026-12-21T00:00:00Z'))).toBe('annulee')
    expect(etatInvitation({ ...i, annulee_le: 'x', utilisee_le: 'x' })).toBe('utilisee')
  })

  it('un poste tenu plus de 12 h est signalé', () => {
    const debut = '2026-12-19T06:00:00Z'
    expect(priseOubliee(debut, new Date('2026-12-19T18:00:00Z'))).toBe(false)
    expect(priseOubliee(debut, new Date('2026-12-19T18:00:01Z'))).toBe(true)
  })
})
