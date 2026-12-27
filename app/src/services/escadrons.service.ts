// Escadrons proposés à la création d'un vol (migration 011). Écriture réservée à l'admin (RLS), tracée par la base.
import { AppError } from '@/lib/errors'
import { requireNeon, resultat } from '@/lib/neon'

export type Escadron = { id: number; nom: string; actif: boolean }

/** Liste d'origine : sert si la liste de la base est illisible, pour ne jamais bloquer la saisie d'un vol. */
export const ESCADRONS_SECOURS = ['TRANSPORT', 'CHASSE', 'BAT', 'BET', 'BAL', 'BAK', 'GND', 'Autre']

export const escadronsProposes = (liste: Escadron[] | undefined) =>
  liste?.length ? liste.filter((e) => e.actif).map((e) => e.nom) : ESCADRONS_SECOURS

function nomValide(nom: string) {
  const n = nom.trim().replace(/\s+/g, ' ')
  if (n.length < 2 || n.length > 30) throw new AppError("Nom d'escadron : 2 à 30 caractères.", 'texte')
  return n
}

async function sansDoublon<T>(ecriture: Promise<T>): Promise<T> {
  try {
    return await ecriture
  } catch (e) {
    if (e instanceof AppError && e.code === '23505')
      throw new AppError('Cet escadron existe déjà (peut-être masqué) : voyez la liste.', '23505', e)
    throw e
  }
}

export const escadronsService = {
  async lister(): Promise<Escadron[]> {
    return resultat<Escadron[]>(requireNeon().from('escadrons').select('id, nom, actif').order('ordre').order('nom'))
  },
  async ajouter(nom: string) {
    await sansDoublon(
      resultat<unknown>(
        requireNeon()
          .from('escadrons')
          .insert({ nom: nomValide(nom) }),
      ),
    )
  },
  async modifier(v: { id: number; nom?: string; actif?: boolean }) {
    const champs = {
      ...(v.nom !== undefined && { nom: nomValide(v.nom) }),
      ...(v.actif !== undefined && { actif: v.actif }),
    }
    const lignes = await sansDoublon(
      resultat<unknown[]>(requireNeon().from('escadrons').update(champs).eq('id', v.id).select('id')),
    )
    if (!lignes?.length) throw new AppError('Aucune modification enregistrée. Actualisez la page.', 'introuvable')
  },
}
