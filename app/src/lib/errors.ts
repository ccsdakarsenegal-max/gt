import * as Sentry from '@sentry/react'

/** Erreur normalisée de l'app : `message` est toujours lisible par un utilisateur. */
export class AppError extends Error {
  readonly code: string
  readonly original?: unknown
  constructor(message: string, code = 'unknown', original?: unknown) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.original = original
  }
}

type MaybePostgrest = { code?: string; message?: string; status?: number }

const MESSAGES: Record<string, string> = {
  '42501': "Vous n'avez pas les droits pour cette action.",
  PGRST116: 'Élément introuvable.',
  '23505': 'Cet élément existe déjà.',
  '23503': 'Cet élément est utilisé ailleurs et ne peut pas être modifié.',
  invalid_credentials: 'Matricule ou mot de passe incorrect.',
  compte_en_attente: "Votre compte attend la validation de l'administrateur.",
  compte_desactive: "Votre compte est désactivé. Contactez l'administrateur.",
}

/** Convertit n'importe quelle erreur (Neon, réseau, JS) en AppError. */
export function toAppError(e: unknown): AppError {
  if (e instanceof AppError) return e
  const err = (e ?? {}) as MaybePostgrest
  // Règles métier levées par la base (triggers) : leur message est déjà rédigé pour l'utilisateur.
  if ((err.code === '23514' || err.code === 'P0001') && err.message) return new AppError(err.message, err.code, e)
  if (err.code && MESSAGES[err.code]) return new AppError(MESSAGES[err.code], err.code, e)
  if (e instanceof TypeError && /fetch/i.test(e.message)) {
    return new AppError('Connexion impossible. Vérifiez votre réseau.', 'network', e)
  }
  return new AppError('Une erreur est survenue. Réessayez.', err.code ?? 'unknown', e)
}

const ERREURS_ATTENDUES = new Set([
  'invalid_credentials',
  'compte_en_attente',
  'compte_desactive',
  'compte_introuvable',
  'matricule_existant',
  '42501', // droits refusés (RLS)
  '23505',
  '23514', // règle métier refusée par la base
  'introuvable',
  'motif',
  'observation',
  'texte',
  'vol',
  'session',
])

/** Envoie l'erreur à Sentry (si configuré) sans bloquer l'interface. */
export function reportError(e: unknown) {
  const appError = toAppError(e)
  // Pas de bruit dans Sentry pour les coupures réseau ni les refus attendus (mot de passe, compte).
  if (appError.code === 'network' || ERREURS_ATTENDUES.has(appError.code)) return
  Sentry.captureException(appError.original ?? appError, { tags: { code: appError.code } })
  if (import.meta.env.DEV) console.error('[app]', appError)
}
