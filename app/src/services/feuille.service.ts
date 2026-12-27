// Feuille de route : axes et notes d'action (migration 010). Écriture réservée au chef de salle (RLS).
import { AppError } from '@/lib/errors'
import { requireNeon, resultat } from '@/lib/neon'

export const STATUTS = ['Ouverte', 'En cours', 'Faite', 'Abandonnée'] as const
export type Statut = (typeof STATUTS)[number]
export type Axe = {
  id: string
  titre: string
  responsable: string
  echeance: string | null
  avancement: number
  archive: boolean
}
export type Note = {
  id: string
  axe_id: string | null
  texte: string
  responsable: string
  echeance: string | null
  haute: boolean
  statut: Statut
}
export type NouvelAxe = Pick<Axe, 'titre' | 'responsable' | 'echeance'>
export type NouvelleNote = Pick<Note, 'axe_id' | 'texte' | 'responsable' | 'echeance' | 'haute'>

export const noteOuverte = (n: Note) => n.statut === 'Ouverte' || n.statut === 'En cours'
/** Échéance dépassée : le jour de l'échéance lui-même n'est pas un retard (jour UTC). */
export const echue = (echeance: string | null, maintenant = new Date()) =>
  !!echeance && echeance < maintenant.toISOString().slice(0, 10)

/** À traiter d'abord : en retard, puis priorité haute, puis échéance la plus proche. */
export function trierNotes<N extends Note>(notes: N[], maintenant = new Date()): N[] {
  const rang = (n: Note) => (noteOuverte(n) ? (echue(n.echeance, maintenant) ? 0 : n.haute ? 1 : 2) : 3)
  return [...notes].sort((a, b) => rang(a) - rang(b) || (a.echeance ?? '9999').localeCompare(b.echeance ?? '9999'))
}

function exiger(texte: string, message: string) {
  const t = texte.trim()
  if (t.length < 3) throw new AppError(message, 'texte')
  return t
}

/** La RLS ne lève pas d'erreur sur un UPDATE refusé : aucune ligne touchée = droits insuffisants. */
async function modifier(table: 'axes' | 'notes', id: string, champs: object) {
  const lignes = await resultat<{ id: string }[]>(requireNeon().from(table).update(champs).eq('id', id).select('id'))
  if (!lignes?.length) throw new AppError('Réservé au chef de salle.', '42501')
}

export const feuilleService = {
  async axes(): Promise<Axe[]> {
    return resultat<Axe[]>(
      requireNeon()
        .from('axes')
        .select('id, titre, responsable, echeance, avancement, archive')
        .eq('archive', false)
        .order('cree_le'),
    )
  },
  async notes(): Promise<Note[]> {
    return trierNotes(
      await resultat<Note[]>(
        requireNeon()
          .from('notes')
          .select('id, axe_id, texte, responsable, echeance, haute, statut')
          .order('cree_le', { ascending: false })
          .limit(300),
      ),
    )
  },
  async creerAxe(a: NouvelAxe) {
    const titre = exiger(a.titre, 'Écrivez l’intitulé de l’axe.')
    await resultat<unknown>(
      requireNeon()
        .from('axes')
        .insert({ titre, responsable: a.responsable.trim(), echeance: a.echeance || null }),
    )
  },
  async creerNote(n: NouvelleNote) {
    const texte = exiger(n.texte, 'Écrivez la note.')
    await resultat<unknown>(
      requireNeon()
        .from('notes')
        .insert({
          texte,
          responsable: n.responsable.trim(),
          echeance: n.echeance || null,
          haute: n.haute,
          axe_id: n.axe_id || null,
        }),
    )
  },
  majAxe: (id: string, champs: Partial<Pick<Axe, 'avancement' | 'archive'>>) => modifier('axes', id, champs),
  majNote: (id: string, statut: Statut) => modifier('notes', id, { statut }),
}
