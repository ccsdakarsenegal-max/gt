// Administration des comptes (RLS : réservé au rôle admin ; chaque action va en main courante).
import { AppError } from '@/lib/errors'
import { requireNeon, resultat } from '@/lib/neon'
import { POSTES, type CodePoste, type StatutCompte } from './auth.service'
import type { Entree } from './journal.service'
import type { Role } from './session.service'

export type Compte = {
  id: string
  matricule: string
  grade: string
  nom_complet: string
  unite: string
  role: Role
  statut: StatutCompte
  cree_le: string
  qualifications: { poste: CodePoste; confirmee: boolean }[]
}

export const ROLES: [Role, string][] = [
  ['operateur', 'Opérateur'],
  ['chef_de_salle', 'Chef de salle'],
  ['admin', 'Administrateur'],
]

export type Fiche = Pick<Compte, 'grade' | 'nom_complet' | 'unite'>
export type ChampsCompte = Partial<Fiche & { statut: StatutCompte; role: Role }>

export type Invitation = {
  matricule: string
  role: Role
  cree_le: string
  expire_le: string
  utilisee_le: string | null
  annulee_le: string | null
  auteur: { grade: string; nom_complet: string } | null
}
export type EtatInvitation = 'attente' | 'utilisee' | 'expiree' | 'annulee'

export function etatInvitation(i: Invitation, maintenant = new Date()): EtatInvitation {
  if (i.utilisee_le) return 'utilisee'
  if (i.annulee_le) return 'annulee'
  return new Date(i.expire_le) <= maintenant ? 'expiree' : 'attente'
}

/** Rôles qu'une invitation peut donner (la base refuse « admin »). */
export const ROLES_INVITATION = ROLES.filter(([r]) => r !== 'admin')

/** Une vacation dure 12 h : au-delà, le poste a sans doute été oublié. */
export const priseOubliee = (debut: string, maintenant = new Date()) =>
  maintenant.getTime() - new Date(debut).getTime() > 12 * 3_600_000

const simplifier = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Recherche sans accents ni casse ; chaque mot doit figurer dans le grade, le nom, le matricule ou l'unité. */
export function filtrerComptes(liste: Compte[], statut: StatutCompte | 'tous', recherche: string): Compte[] {
  const mots = simplifier(recherche).split(/\s+/).filter(Boolean)
  return liste.filter((c) => {
    const texte = simplifier(`${c.grade} ${c.nom_complet} ${c.matricule} ${c.unite}`)
    return (statut === 'tous' || c.statut === statut) && mots.every((m) => texte.includes(m))
  })
}

/** Ce qu'il faut écrire pour que les qualifications confirmées soient exactement `voulues`. */
export function ecartQualifications(c: Compte, voulues: CodePoste[]) {
  const etat = (p: CodePoste) => c.qualifications.find((q) => q.poste === p)?.confirmee
  return {
    ajouter: POSTES.filter((p) => voulues.includes(p) && etat(p) === undefined),
    confirmer: POSTES.filter((p) => voulues.includes(p) && etat(p) === false),
    retirer: POSTES.filter((p) => !voulues.includes(p) && etat(p) === true),
  }
}

/** Catégories de l'historique : entrées automatiques de la main courante, reconnues à leur début. */
export const CATEGORIES = [
  ['tout', 'Tout'],
  ['comptes', 'Comptes'],
  ['invitations', 'Invitations'],
  ['postes', 'Postes'],
  ['escadrons', 'Escadrons'],
] as const
export type Categorie = (typeof CATEGORIES)[number][0]
// Motifs ancrés sur le texte fixe de la base (« _ » = un caractère, codes de 2 ou 3 lettres) : un nom d'opérateur
// contenant « libéré par » ne peut pas faire passer une autre entrée pour une action d'administration.
export const MOTIFS: Record<Exclude<Categorie, 'tout'>, string[]> = {
  comptes: ['Compte %'],
  invitations: ['Invitation %'],
  postes: ['Poste __ libéré par %', 'Poste ___ libéré par %'],
  escadrons: ['Escadron %'],
}

function exigerLigne(lignes: unknown[] | null) {
  if (!lignes?.length) throw new AppError('Aucune modification enregistrée. Actualisez la page.', 'introuvable')
}

export const adminService = {
  async comptes(): Promise<Compte[]> {
    return resultat<Compte[]>(
      requireNeon()
        .from('profils')
        .select('id, matricule, grade, nom_complet, unite, role, statut, cree_le, qualifications(poste, confirmee)')
        .order('cree_le', { ascending: false }),
    )
  },

  /** Confirme exactement les qualifications voulues ; une qualification non déclarée est ajoutée. */
  async confirmerQualifications(c: Compte, voulues: CodePoste[]) {
    const neon = requireNeon()
    const { ajouter, confirmer, retirer } = ecartQualifications(c, voulues)
    if (ajouter.length)
      await resultat<unknown>(
        neon.from('qualifications').insert(ajouter.map((poste) => ({ profil_id: c.id, poste, confirmee: true }))),
      )
    for (const [postes, confirmee] of [
      [confirmer, true],
      [retirer, false],
    ] as const)
      if (postes.length)
        exigerLigne(
          await resultat<unknown[]>(
            neon.from('qualifications').update({ confirmee }).eq('profil_id', c.id).in('poste', postes).select('poste'),
          ),
        )
  },

  async modifier(id: string, champs: ChampsCompte) {
    exigerLigne(await resultat<unknown[]>(requireNeon().from('profils').update(champs).eq('id', id).select('id')))
  },

  async invitations(): Promise<Invitation[]> {
    return resultat<Invitation[]>(
      requireNeon()
        .from('invitations')
        .select('matricule, role, cree_le, expire_le, utilisee_le, annulee_le, auteur:profils(grade, nom_complet)')
        .order('cree_le', { ascending: false }),
    )
  },

  async inviter(v: { matricule: string; role: Role }) {
    const matricule = v.matricule.replace(/\s+/g, '')
    if (!matricule) throw new AppError('Indiquez le matricule à inviter.', 'texte')
    try {
      await resultat<unknown>(requireNeon().from('invitations').insert({ matricule, role: v.role }))
    } catch (e) {
      if (e instanceof AppError && e.code === '23505')
        throw new AppError('Ce matricule a déjà une invitation : voyez la liste ci-dessous.', '23505', e)
      throw e
    }
  },

  /** Annuler ou renouveler : les dates sont fixées par la base. */
  async basculerInvitation(v: { matricule: string; annuler: boolean }) {
    exigerLigne(
      await resultat<unknown[]>(
        requireNeon()
          .from('invitations')
          .update({ annulee_le: v.annuler ? new Date().toISOString() : null })
          .eq('matricule', v.matricule)
          .select('matricule'),
      ),
    )
  },

  async libererPoste(v: { priseId: string; motif: string }) {
    const motif = v.motif.trim()
    if (motif.length < 3) throw new AppError('Indiquez le motif de la libération.', 'motif')
    const lignes = await resultat<unknown[]>(
      requireNeon()
        .from('prises_de_service')
        .update({ fin: new Date().toISOString(), liberation_motif: motif })
        .eq('id', v.priseId)
        .is('fin', null)
        .select('id'),
    )
    if (!lignes?.length) throw new AppError('Ce poste est déjà libre. Actualisez.', 'introuvable')
  },

  /** Seules les entrées « auto » comptent : écrites par la base, personne ne peut les imiter. */
  async historique(categorie: Categorie, recherche: string, limite: number): Promise<Entree[]> {
    const motifs = categorie === 'tout' ? Object.values(MOTIFS).flat() : MOTIFS[categorie]
    let q = requireNeon()
      .from('journal')
      .select('id, horodatage, type, texte, important, auteur:profils(grade, nom_complet)')
      .eq('type', 'auto')
      .or(motifs.map((m) => `texte.like.${m.replaceAll('%', '*')}`).join(','))
    const mot = recherche.trim().replace(/[\\%_*]/g, '')
    if (mot) q = q.ilike('texte', `%${mot}%`)
    return resultat<Entree[]>(q.order('horodatage', { ascending: false }).limit(limite))
  },
}
