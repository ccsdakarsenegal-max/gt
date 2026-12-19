// Demande d'accès coupée entre la création du compte et celle de la fiche : l'admin ne la voyait jamais.
import { beforeEach, expect, it, vi } from 'vitest'
import { authService } from './auth.service'

const faux = vi.hoisted(() => ({
  fiche: null as { id: string } | null,
  mdpBon: true,
  inserts: [] as string[],
}))
vi.mock('@/lib/env', () => ({ isDemoMode: false, env: {} }))
vi.mock('@/lib/neon', () => ({
  requireNeon: () => ({
    auth: {
      signUp: { email: async () => ({ data: null, error: { code: 'user_already_exists' } }) },
      signIn: {
        email: async () =>
          faux.mdpBon
            ? { data: { user: { id: 'u1' } }, error: null }
            : { data: null, error: { code: 'invalid_credentials' } },
      },
      signOut: async () => {},
    },
    from: (table: string) => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: faux.fiche, error: null }) }) }),
      insert: async () => {
        faux.inserts.push(table)
        return { error: null }
      },
    }),
  }),
}))

const demander = () =>
  authService.demanderAcces({
    matricule: 'AB12',
    grade: 'Sgt',
    nomComplet: 'Démo',
    unite: 'CCS',
    qualifications: ['FC'],
    motDePasse: 'valeur-de-test',
  })

beforeEach(() => Object.assign(faux, { fiche: null, mdpBon: true, inserts: [] }))

it('le même mot de passe complète la demande', async () => {
  await demander()
  expect(faux.inserts).toEqual(['profils', 'qualifications'])
})

it('refuse si la fiche existe déjà, ou si le mot de passe diffère', async () => {
  faux.fiche = { id: 'u1' }
  await expect(demander()).rejects.toMatchObject({ code: 'matricule_existant' })
  Object.assign(faux, { fiche: null, mdpBon: false })
  await expect(demander()).rejects.toMatchObject({ code: 'matricule_existant' })
  expect(faux.inserts).toEqual([])
})
