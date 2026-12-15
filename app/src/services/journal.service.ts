// Main courante : ajout seul (aucune modification ni suppression, bloqué en base).
import { AppError } from '@/lib/errors'
import { requireNeon, resultat } from '@/lib/neon'

export type Entree = {
  id: number
  horodatage: string
  type: 'auto' | 'libre' | 'rectificatif'
  texte: string
  important: boolean
  auteur: { grade: string; nom_complet: string } | null
}

export const journalService = {
  async lister(limite = 200): Promise<Entree[]> {
    return resultat<Entree[]>(
      requireNeon()
        .from('journal')
        .select('id, horodatage, type, texte, important, auteur:profils(grade, nom_complet)')
        .order('horodatage', { ascending: false })
        .limit(limite),
    )
  },

  async ecrire(texte: string, important: boolean) {
    if (!texte.trim()) throw new AppError("Écrivez l'entrée.", 'texte')
    await resultat<unknown>(requireNeon().from('journal').insert({ texte: texte.trim(), important }))
  },
}
