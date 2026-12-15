// Détresse : un événement ouvert à la fois ; chaque point horodaté à la seconde ; clôture avec résumé
// (entrée « Important » en main courante écrite par la base).
import { AppError, toAppError } from '@/lib/errors'
import { requireNeon, resultat } from '@/lib/neon'

/** Recueil d'informations (A) et actions (B), repris de la v1. */
export const POINTS_A = [
  'Nature de l’urgence ou de la détresse',
  'Heure',
  'Indicatif et type de l’a/c',
  'Position polaire par rapport à ANITTI',
  'Altitude',
  'Cap',
  'Mesures en cours (avion sur zone, dérouté)',
  'Carburant',
  'Armement',
  'Nombre de personnes à bord',
  'Divers (éjection, remarques)',
]
export const POINTS_B = [
  'Cap-distance (pigeons) sur le terrain le plus proche',
  'Faire préciser nature des ennuis et intentions',
  'Faire afficher IFF/SIF Emergency si panne grave',
  'Confirmer l’ident détresse',
  'Rendre compte au MC',
  'Effectuer le plotting de la piste',
  'Rappeler consignes d’abandon de bord (contrôle et garde)',
  'Lire les procédures de secours à la demande',
  'Surveiller l’écran radar',
  'Éjection : rappeler le FL avant lequel éjecter',
  'Déterminer séparation siège/avion et siège/pilote',
  'Suivre la descente en parachute',
  'Perte de plot : position, heure, cap, altitude',
  'Patrouille : maintenir les équipiers sur place',
  'Reporter sur le compte rendu d’incidents graves',
]

type Profil = { grade: string; nom_complet: string } | null
export type Detresse = {
  id: string
  ouverte_le: string
  close_le: string | null
  resume: string | null
  ouvreur: Profil
  points: { point_code: string; coche_le: string; cocheur: Profil }[]
}

const CHAMPS =
  'id, ouverte_le, close_le, resume, ouvreur:profils!detresses_ouverte_par_fkey(grade, nom_complet), points:detresse_points(point_code, coche_le, cocheur:profils(grade, nom_complet))'

export const detresseService = {
  /** Dernières détresses, la plus récente d'abord (l'ouverte, s'il y en a une, est en tête). */
  async recentes(): Promise<Detresse[]> {
    return resultat<Detresse[]>(
      requireNeon().from('detresses').select(CHAMPS).order('ouverte_le', { ascending: false }).limit(5),
    )
  },

  async ouvrir() {
    const { error } = await requireNeon().from('detresses').insert({})
    if (!error) return
    if ((error as { code?: string }).code === '23505')
      throw new AppError('Une détresse est déjà ouverte.', '23505', error)
    throw toAppError(error)
  },

  async cocher(detresseId: string, code: string) {
    await resultat<unknown>(requireNeon().from('detresse_points').insert({ detresse_id: detresseId, point_code: code }))
  },

  async clore(detresseId: string, resume: string) {
    if (resume.trim().length < 3) throw new AppError('Rédigez le résumé avant de clore.', 'texte')
    await resultat<unknown>(
      requireNeon()
        .from('detresses')
        .update({ close_le: new Date().toISOString(), resume: resume.trim() })
        .eq('id', detresseId),
    )
  },
}
