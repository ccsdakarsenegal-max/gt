// Postes, check-lists et prises de service. Les règles (qualification, check-list complète,
// motif de défaut, entrées de main courante) sont appliquées par la base (migration 002).
import { AppError, toAppError } from '@/lib/errors'
import { requireNeon, resultat } from '@/lib/neon'

export type Controle = { id: number; ordre: number; libelle: string }
export type Prise = {
  id: string
  profil_id: string
  debut: string
  arme_le: string | null
  defaut_motif: string | null
  defaut_le: string | null
  titulaire: { grade: string; nom_complet: string } | null
  coches: number[]
}
export type Poste = {
  code: string
  libelle: string
  qualification: string
  phases: string
  controles: Controle[]
  prise: Prise | null
}
export type EtatPoste = 'libre' | 'armement' | 'arme' | 'defaut'

export function etatPoste(p: Poste): EtatPoste {
  if (!p.prise) return 'libre'
  if (p.prise.defaut_motif) return 'defaut'
  return p.prise.arme_le ? 'arme' : 'armement'
}

export const postesService = {
  async lister(): Promise<Poste[]> {
    const neon = requireNeon()
    type LignePrise = Omit<Prise, 'coches'> & { poste_code: string; controles_coches: { controle_id: number }[] }
    const [postes, prises] = await Promise.all([
      resultat<Omit<Poste, 'prise'>[]>(
        neon
          .from('postes')
          .select('code, libelle, qualification, phases, controles(id, ordre, libelle)')
          .order('ordre'),
      ),
      resultat<LignePrise[]>(
        neon
          .from('prises_de_service')
          .select(
            'id, poste_code, profil_id, debut, arme_le, defaut_motif, defaut_le, titulaire:profils(grade, nom_complet), controles_coches(controle_id)',
          )
          .is('fin', null),
      ),
    ])
    return postes.map((p) => {
      const pr = prises.find((x) => x.poste_code === p.code)
      return {
        ...p,
        controles: [...p.controles].sort((a, b) => a.ordre - b.ordre),
        prise: pr ? { ...pr, coches: pr.controles_coches.map((c) => c.controle_id) } : null,
      }
    })
  },

  async prendre(code: string) {
    const { error } = await requireNeon().from('prises_de_service').insert({ poste_code: code })
    if (!error) return
    if ((error as { code?: string }).code === '23505')
      throw new AppError('Ce poste vient d’être pris, ou vous tenez déjà un poste.', '23505', error)
    throw toAppError(error)
  },

  async cocher(priseId: string, controleId: number) {
    await resultat<unknown>(
      requireNeon().from('controles_coches').insert({ prise_id: priseId, controle_id: controleId }),
    )
  },

  async armer(priseId: string) {
    await maj(priseId, { arme_le: new Date().toISOString() })
  },

  async signalerDefaut(priseId: string, motif: string) {
    if (motif.trim().length < 3) throw new AppError('Indiquez le motif du défaut.', 'motif')
    await maj(priseId, { defaut_motif: motif.trim() })
  },

  async quitter(priseId: string) {
    await maj(priseId, { fin: new Date().toISOString() })
  },
}

async function maj(priseId: string, champs: Record<string, string>) {
  const lignes = await resultat<{ id: string }[]>(
    requireNeon().from('prises_de_service').update(champs).eq('id', priseId).select('id'),
  )
  if (!lignes?.length) throw new AppError("Ce poste n'est plus à vous. Actualisez.", 'introuvable')
}
