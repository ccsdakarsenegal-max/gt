// Radios : 7 lignes fixes. Mises à jour par le SMO armé, le chef de salle ou l'admin (RLS).
import { AppError } from '@/lib/errors'
import { requireNeon, resultat } from '@/lib/neon'

export type EtatRadio = 'non_verifiee' | 'ok' | 'panne'
export type Radio = {
  code: string
  etat: EtatRadio
  observation: string
  controle_le: string | null
  controleur: { grade: string; nom_complet: string } | null
}

export const radiosService = {
  async lister(): Promise<Radio[]> {
    return resultat<Radio[]>(
      requireNeon()
        .from('radios')
        .select('code, etat, observation, controle_le, controleur:profils(grade, nom_complet)')
        .order('ordre'),
    )
  },

  async mettreAJour(code: string, etat: EtatRadio, observation: string) {
    if (etat === 'panne' && observation.trim().length < 3)
      throw new AppError('Décrivez la panne dans l’observation.', 'observation')
    const lignes = await resultat<{ code: string }[]>(
      requireNeon().from('radios').update({ etat, observation: observation.trim() }).eq('code', code).select('code'),
    )
    if (!lignes?.length) throw new AppError('Réservé au SMO armé ou au chef de salle.', '42501')
  },
}
