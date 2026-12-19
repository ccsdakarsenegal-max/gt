// Authentification par matricule (Neon Auth / Better Auth). Better Auth exige un e-mail : le matricule est
// converti en adresse interne (jamais affichée, jamais utilisée pour envoyer un e-mail).
import { isDemoMode } from '@/lib/env'
import { AppError, toAppError } from '@/lib/errors'
import { requireNeon } from '@/lib/neon'

export const DOMAINE_INTERNE = 'cidolfus.local'

export type StatutCompte = 'en_attente' | 'actif' | 'desactive'
export type Identifiants = { matricule: string; motDePasse: string }

/** Postes de la salle : une qualification = le droit d'armer ce poste. */
export const POSTES = ['MC', 'FC', 'AC', 'TPO', 'ASO', 'SMO'] as const
export type CodePoste = (typeof POSTES)[number]

/** Grades proposés (abréviations de la salle). À confirmer par le commandement. */
export const GRADES = [
  ['Sgt', 'Sergent'],
  ['Sgt-chef', 'Sergent-chef'],
  ['Adj', 'Adjudant'],
  ['Adj-chef', 'Adjudant-chef'],
  ['Asp', 'Aspirant'],
  ['S/Ltt', 'Sous-lieutenant'],
  ['Ltt', 'Lieutenant'],
  ['Cne', 'Capitaine'],
  ['Cdt', 'Commandant'],
  ['Lt-col', 'Lieutenant-colonel'],
  ['Col', 'Colonel'],
] as const

export const MDP_MIN = 10

export type DemandeAcces = {
  matricule: string
  grade: string
  nomComplet: string
  unite: string
  qualifications: CodePoste[]
  motDePasse: string
}

/** Erreurs de saisie, par champ. Vide = demande valide. */
export function validerDemande(d: DemandeAcces): Partial<Record<keyof DemandeAcces, string>> {
  const e: Partial<Record<keyof DemandeAcces, string>> = {}
  if (!d.matricule.trim()) e.matricule = 'Indiquez votre matricule.'
  if (!d.grade) e.grade = 'Choisissez votre grade.'
  if (!d.nomComplet.trim()) e.nomComplet = 'Indiquez votre nom complet.'
  if (!d.unite.trim()) e.unite = 'Indiquez votre unité.'
  // Mêmes limites que la base (migration 009).
  if (d.matricule.trim().length > 60) e.matricule = '60 caractères maximum.'
  if (d.nomComplet.trim().length > 120) e.nomComplet = '120 caractères maximum.'
  if (d.unite.trim().length > 120) e.unite = '120 caractères maximum.'
  if (d.qualifications.length === 0) e.qualifications = 'Cochez au moins une qualification.'
  if (d.motDePasse.length < MDP_MIN) e.motDePasse = `${MDP_MIN} caractères minimum.`
  return e
}

/** « 12 34 56 » → « 123456@cidolfus.local ». */
export function matriculeVersEmail(matricule: string): string {
  return `${matricule.replace(/\s+/g, '').toLowerCase()}@${DOMAINE_INTERNE}`
}

function verifierStatut(statut: StatutCompte | null | undefined) {
  if (statut === 'en_attente')
    throw new AppError(toAppError({ code: 'compte_en_attente' }).message, 'compte_en_attente')
  if (statut === 'desactive') throw new AppError(toAppError({ code: 'compte_desactive' }).message, 'compte_desactive')
  if (statut !== 'actif')
    throw new AppError(
      'Votre demande est incomplète. Refaites « Demander un accès » avec le même matricule et le même mot de passe.',
      'compte_introuvable',
    )
}

/** Refus de Better Auth (code brut) traduits pour l'utilisateur. */
const MESSAGES_AUTH: Record<string, string> = {
  INVALID_PASSWORD: 'Mot de passe actuel incorrect.',
  PASSWORD_COMPROMISED: 'Ce mot de passe figure dans des fuites connues. Choisissez-en un autre.',
  PASSWORD_TOO_SHORT: 'Mot de passe trop court.',
  PASSWORD_TOO_LONG: 'Mot de passe trop long (128 caractères maximum).',
  INVALID_EMAIL: 'Matricule invalide : lettres et chiffres uniquement.',
  TOO_MANY_REQUESTS: 'Trop de tentatives. Patientez une minute puis réessayez.',
  INVALID_ORIGIN: 'Adresse du site non autorisée. Prévenez l’administrateur.',
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Neon Auth lève (ou renvoie) une erreur au code normalisé : on la traduit en code de l'app. */
function erreurAuth(e: unknown): AppError {
  // Le code brut de Better Auth est dans e.error.code (le code normalisé peut être « validation_failed »).
  const err = e as { code?: string; error?: { code?: string } } | null
  const codes = [err?.code, err?.error?.code]
  if (codes.some((c) => c === 'user_already_exists' || c?.startsWith('USER_ALREADY_EXISTS')))
    return new AppError('Ce matricule a déjà un compte.', 'matricule_existant', e)
  const brut = (e as { status?: number } | null)?.status === 429 ? 'TOO_MANY_REQUESTS' : (err?.error?.code ?? err?.code)
  if (brut && MESSAGES_AUTH[brut]) return new AppError(MESSAGES_AUTH[brut], brut, e)
  const app = toAppError(e)
  // Code inconnu : on l'affiche pour pouvoir diagnostiquer (jamais de détail sensible dans ces codes).
  return app.code === 'unknown' || app.message.startsWith('Une erreur')
    ? new AppError(`Une erreur est survenue (${brut ?? app.code}). Réessayez.`, brut ?? app.code, e)
    : app
}

/** Appel Neon Auth : renvoie `data`, ou lève une AppError (qu'il lève ou renvoie { error }). */
async function appelAuth<T>(appel: () => Promise<{ data: T | null; error: unknown }>): Promise<T> {
  let r: { data: T | null; error: unknown }
  try {
    r = await appel()
  } catch (e) {
    throw erreurAuth(e)
  }
  if (r.error || !r.data) throw erreurAuth(r.error)
  return r.data
}

export type ChangementMdp = { actuel: string; nouveau: string; confirmation: string }

export function validerChangement(c: ChangementMdp): Partial<Record<keyof ChangementMdp, string>> {
  const e: Partial<Record<keyof ChangementMdp, string>> = {}
  if (!c.actuel) e.actuel = 'Mot de passe actuel requis.'
  if (c.nouveau.length < MDP_MIN) e.nouveau = `${MDP_MIN} caractères minimum.`
  else if (c.nouveau === c.actuel) e.nouveau = 'Choisissez un mot de passe différent de l’actuel.'
  if (c.confirmation !== c.nouveau) e.confirmation = 'Les deux mots de passe ne correspondent pas.'
  return e
}

export const authService = {
  /** Le titulaire change lui-même son mot de passe ; ses autres sessions sont fermées. */
  async changerMotDePasse(c: ChangementMdp): Promise<void> {
    if (Object.keys(validerChangement(c)).length) throw new AppError('Formulaire incomplet.', 'mdp')
    if (isDemoMode) {
      await wait(500)
      return
    }
    await appelAuth(() =>
      requireNeon().auth.changePassword({
        currentPassword: c.actuel,
        newPassword: c.nouveau,
        revokeOtherSessions: true,
      }),
    )
  },

  /**
   * Crée le compte Better Auth, puis, avec sa session, la fiche `profils` en attente et les
   * qualifications non confirmées (la RLS n'autorise que ça). Puis déconnexion :
   * un compte en attente n'a pas de session.
   *
   * Si un premier envoi a été coupé entre le compte et la fiche, l'administrateur ne voit rien : renvoyer la
   * demande avec le même mot de passe la complète.
   */
  async demanderAcces(d: DemandeAcces): Promise<void> {
    if (isDemoMode) {
      // Démo : le matricule 111111 existe déjà.
      await wait(600)
      if (d.matricule.trim() === '111111') throw new AppError('Ce matricule a déjà un compte.', 'matricule_existant')
      return
    }
    const neon = requireNeon()
    const matricule = d.matricule.replace(/\s+/g, '')
    const email = matriculeVersEmail(matricule)
    let reprise = false
    const data = await appelAuth(() =>
      neon.auth.signUp.email({ email, password: d.motDePasse, name: `${d.grade} ${d.nomComplet.trim()}` }),
    ).catch(async (dejaInscrit: AppError) => {
      if (dejaInscrit.code !== 'matricule_existant') throw dejaInscrit
      reprise = true
      return appelAuth(() => neon.auth.signIn.email({ email, password: d.motDePasse })).catch(() => {
        throw dejaInscrit
      })
    })
    try {
      if (reprise) {
        const { data: fiche, error } = await neon.from('profils').select('id').eq('id', data.user.id).maybeSingle()
        if (error) throw toAppError(error)
        if (fiche) throw new AppError('Ce matricule a déjà un compte.', 'matricule_existant')
      }
      const { error: e1 } = await neon.from('profils').insert({
        id: data.user.id,
        matricule,
        grade: d.grade,
        nom_complet: d.nomComplet.trim(),
        unite: d.unite.trim(),
      })
      if (e1) throw toAppError(e1)
      const { error: e2 } = await neon
        .from('qualifications')
        .insert(d.qualifications.map((poste) => ({ profil_id: data.user.id, poste })))
      if (e2) throw toAppError(e2)
    } finally {
      await neon.auth.signOut()
    }
  },

  async connexion({ matricule, motDePasse }: Identifiants): Promise<void> {
    if (isDemoMode) {
      // Démo : tout matricule passe, sauf 000000 (mauvais mot de passe) et 999999 (compte en attente).
      await wait(500)
      if (matricule.trim() === '000000') throw toAppError({ code: 'invalid_credentials' })
      return verifierStatut(matricule.trim() === '999999' ? 'en_attente' : 'actif')
    }
    const neon = requireNeon()
    const data = await appelAuth(() =>
      neon.auth.signIn.email({ email: matriculeVersEmail(matricule), password: motDePasse }),
    )
    try {
      const { data: profil, error: e2 } = await neon
        .from('profils')
        .select('statut')
        .eq('id', data.user.id)
        .maybeSingle()
      if (e2) throw toAppError(e2)
      verifierStatut(profil?.statut as StatutCompte | undefined)
    } catch (e) {
      await neon.auth.signOut() // pas de session ouverte pour un compte non actif
      throw e
    }
  },
}
