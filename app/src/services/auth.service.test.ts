import { describe, expect, it } from 'vitest'
import { authService, matriculeVersEmail, validerChangement, validerDemande } from './auth.service'

describe('matriculeVersEmail', () => {
  it('retire les espaces et met en minuscules', () => {
    expect(matriculeVersEmail(' 12 34 56 ')).toBe('123456@cidolfus.local')
    expect(matriculeVersEmail('AB123')).toBe('ab123@cidolfus.local')
  })
})

describe('authService.connexion (mode démo)', () => {
  it('accepte un compte actif', async () => {
    await expect(authService.connexion({ matricule: '123456', motDePasse: 'x' })).resolves.toBeUndefined()
  })
  it('refuse un mauvais mot de passe', async () => {
    await expect(authService.connexion({ matricule: '000000', motDePasse: 'x' })).rejects.toMatchObject({
      message: 'Matricule ou mot de passe incorrect.',
    })
  })
  it('refuse un compte en attente', async () => {
    await expect(authService.connexion({ matricule: '999999', motDePasse: 'x' })).rejects.toMatchObject({
      code: 'compte_en_attente',
    })
  })
})

describe('validerDemande', () => {
  const ok = {
    matricule: '123456',
    grade: 'Ltt',
    nomComplet: 'Moussa Diop',
    unite: 'CDACO',
    qualifications: ['FC' as const],
    motDePasse: 'motdepasse12',
  }
  it('accepte une demande complète', () => {
    expect(validerDemande(ok)).toEqual({})
  })
  it('signale chaque champ manquant', () => {
    const e = validerDemande({ ...ok, matricule: ' ', grade: '', qualifications: [], motDePasse: 'court' })
    expect(Object.keys(e).sort()).toEqual(['grade', 'matricule', 'motDePasse', 'qualifications'])
  })
})

describe('authService.demanderAcces (mode démo)', () => {
  it('refuse un matricule déjà inscrit', async () => {
    await expect(
      authService.demanderAcces({
        matricule: '111111',
        grade: 'Sgt',
        nomComplet: 'A',
        unite: 'B',
        qualifications: ['MC'],
        motDePasse: 'motdepasse12',
      }),
    ).rejects.toMatchObject({ code: 'matricule_existant' })
  })
})

describe('validerChangement', () => {
  it('exige actuel, longueur, différence et confirmation', () => {
    const ok = { actuel: 'ancien-mdp-1', nouveau: 'nouveau-mdp-2', confirmation: 'nouveau-mdp-2' }
    expect(validerChangement(ok)).toEqual({})
    expect(Object.keys(validerChangement({ actuel: '', nouveau: 'court', confirmation: 'x' }))).toEqual([
      'actuel',
      'nouveau',
      'confirmation',
    ])
    expect(validerChangement({ ...ok, nouveau: ok.actuel, confirmation: ok.actuel }).nouveau).toBeTruthy()
  })
})
