import { describe, expect, it, vi } from 'vitest'
import * as Sentry from '@sentry/react'
import { AppError, reportError, toAppError } from './errors'

vi.mock('@sentry/react', () => ({ captureException: vi.fn() }))

describe('toAppError', () => {
  it('traduit un code Postgres connu', () => {
    expect(toAppError({ code: '23505' }).message).toBe('Cet élément existe déjà.')
  })
  it('reconnaît une coupure réseau', () => {
    expect(toAppError(new TypeError('Failed to fetch')).code).toBe('network')
  })
  it('donne un message générique sinon', () => {
    expect(toAppError(new Error('boom')).message).toBe('Une erreur est survenue. Réessayez.')
  })
  it('laisse passer une AppError', () => {
    const e = new AppError('x', 'y')
    expect(toAppError(e)).toBe(e)
  })
})

describe('reportError', () => {
  it("n'envoie pas les refus attendus à Sentry", () => {
    for (const code of [
      'invalid_credentials',
      'compte_en_attente',
      'compte_desactive',
      'compte_introuvable',
      'matricule_existant',
    ]) {
      reportError(new AppError('refus', code))
    }
    expect(Sentry.captureException).not.toHaveBeenCalled()
  })
})
