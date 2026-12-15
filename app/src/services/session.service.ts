// Utilisateur connecté : session Neon Auth + fiche profils (statut, rôle, qualifications confirmées).
import { AppError } from '@/lib/errors'
import { requireNeon, resultat } from '@/lib/neon'
import type { CodePoste } from './auth.service'

export type Role = 'operateur' | 'chef_de_salle' | 'admin'
export type Moi = {
  id: string
  matricule: string
  grade: string
  nomComplet: string
  role: Role
  qualifications: CodePoste[]
}

export const sessionService = {
  /** null = pas connecté (ou compte plus actif : la session est alors fermée). */
  async moi(): Promise<Moi | null> {
    const neon = requireNeon()
    const { data } = await neon.auth.getSession()
    const id = data?.user?.id
    if (!id) return null
    type Ligne = {
      matricule: string
      grade: string
      nom_complet: string
      role: Role
      statut: string
      qualifications: { poste: CodePoste; confirmee: boolean }[]
    }
    const p = await resultat<Ligne | null>(
      neon
        .from('profils')
        .select('matricule, grade, nom_complet, role, statut, qualifications(poste, confirmee)')
        .eq('id', id)
        .maybeSingle(),
    )
    if (!p || p.statut !== 'actif') {
      await neon.auth.signOut()
      return null
    }
    return {
      id,
      matricule: p.matricule,
      grade: p.grade,
      nomComplet: p.nom_complet,
      role: p.role,
      qualifications: p.qualifications.filter((q) => q.confirmee).map((q) => q.poste),
    }
  },

  async deconnexion() {
    await requireNeon().auth.signOut()
  },
}

export function exigerMoi(moi: Moi | null | undefined): Moi {
  if (!moi) throw new AppError('Session expirée. Reconnectez-vous.', 'session')
  return moi
}
