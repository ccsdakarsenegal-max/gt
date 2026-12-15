// Administration des comptes (RLS : réservé au rôle admin ; chaque action va en main courante).
import { requireNeon, resultat } from '@/lib/neon'
import type { CodePoste, StatutCompte } from './auth.service'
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

export const adminService = {
  async comptes(): Promise<Compte[]> {
    return resultat<Compte[]>(
      requireNeon()
        .from('profils')
        .select('id, matricule, grade, nom_complet, unite, role, statut, cree_le, qualifications(poste, confirmee)')
        .order('cree_le', { ascending: false }),
    )
  },

  /** Confirme exactement les qualifications cochées (les autres repassent à non confirmées). */
  async confirmerQualifications(c: Compte, confirmees: CodePoste[]) {
    const neon = requireNeon()
    const oui = c.qualifications.filter((q) => confirmees.includes(q.poste)).map((q) => q.poste)
    const non = c.qualifications.filter((q) => !confirmees.includes(q.poste)).map((q) => q.poste)
    if (oui.length)
      await resultat<unknown>(
        neon.from('qualifications').update({ confirmee: true }).eq('profil_id', c.id).in('poste', oui),
      )
    if (non.length)
      await resultat<unknown>(
        neon.from('qualifications').update({ confirmee: false }).eq('profil_id', c.id).in('poste', non),
      )
  },

  async modifier(id: string, champs: Partial<{ statut: StatutCompte; role: Role }>) {
    await resultat<unknown>(requireNeon().from('profils').update(champs).eq('id', id))
  },
}
