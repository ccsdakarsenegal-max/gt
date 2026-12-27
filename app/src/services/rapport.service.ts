// Rapport d'activité sur une période : lecture seule, à partir des données déjà saisies (aucune table dédiée).
import { requireNeon, resultat } from '@/lib/neon'
import { ajouterJours, decouper, type Bornes } from '@/lib/periode'
import { echue, feuilleService, noteOuverte, trierNotes, type Axe, type Note } from './feuille.service'
import { etatVol, tempsDeVol, type Vol } from './vols.service'

export type NoteDatee = Note & { cree_le: string; maj_le: string }
export type Evenement = { id: number; horodatage: string; texte: string }
export type DetresseCourte = { id: string; ouverte_le: string; close_le: string | null; resume: string | null }
export type DonneesRapport = {
  vols: Vol[]
  notes: NoteDatee[]
  axes: Axe[]
  evenements: Evenement[]
  detresses: DetresseCourte[]
}

const dans = (jour: string | null, b: Bornes) => !!jour && jour >= b.du && jour <= b.au

export function preparerRapport(d: DonneesRapport, b: Bornes, maintenant = new Date()) {
  const vols = d.vols.filter((v) => dans(v.jour, b))
  const realises = vols.filter((v) => v.phase !== 'Annulé')
  // Une note close ne change plus : sa dernière modification est sa clôture.
  const faites = d.notes.filter((n) => n.statut === 'Faite' && dans(n.maj_le.slice(0, 10), b))
  const echeances = d.notes
    .filter((n) => n.statut !== 'Abandonnée' && dans(n.echeance, b))
    .sort((x, y) => x.echeance!.localeCompare(y.echeance!))
  // Sans les deux heures réelles, le temps de vol est inconnu : il n'est pas compté.
  const chronometres = vols.filter((v) => v.phase === 'Atterri' && v.decolle_le && v.atterri_le)
  const { pas, tranches } = decouper(b)
  return {
    vols: realises,
    annules: vols.length - realises.length,
    atterris: realises.filter((v) => etatVol(v, maintenant) === 'atterri').length,
    prioritaires: realises.filter((v) => v.tag === 'EVASAN' || v.tag === 'SAR'),
    minutesDeVol: chronometres.reduce((s, v) => s + (tempsDeVol(v, maintenant) ?? 0), 0),
    sansHeures: realises.filter((v) => v.phase === 'Atterri').length - chronometres.length,
    faites,
    creees: d.notes.filter((n) => dans(n.cree_le.slice(0, 10), b)).length,
    echeances,
    enRetard: trierNotes(
      d.notes.filter((n) => noteOuverte(n) && echue(n.echeance, maintenant)),
      maintenant,
    ),
    axes: d.axes,
    evenements: d.evenements,
    detresses: d.detresses,
    pas,
    tranches: tranches.map((t) => ({
      ...t,
      vols: realises.filter((v) => dans(v.jour, t)).length,
      faites: faites.filter((n) => dans(n.maj_le.slice(0, 10), t)).length,
    })),
  }
}
export type Rapport = ReturnType<typeof preparerRapport>

type Page = PromiseLike<{ data: unknown; error: unknown }>
/** Lit toutes les lignes, page par page : la Data API peut plafonner une réponse sans le dire. */
export async function toutLire<T>(page: (de: number, a: number) => Page): Promise<T[]> {
  const lignes: T[] = []
  for (;;) {
    const lot = await resultat<T[]>(page(lignes.length, lignes.length + 499))
    if (!lot.length) return lignes
    lignes.push(...lot)
  }
}

export const rapportService = {
  async charger(b: Bornes): Promise<DonneesRapport> {
    const db = requireNeon()
    const debut = `${b.du}T00:00:00Z`
    const fin = `${ajouterJours(b.au, 1)}T00:00:00Z`
    const [vols, notes, axes, evenements, detresses] = await Promise.all([
      toutLire<Vol>((de, a) =>
        db
          .from('vols')
          .select('*')
          .gte('jour', b.du)
          .lte('jour', b.au)
          .order('jour')
          .order('h_dep')
          .order('id')
          .range(de, a),
      ),
      toutLire<NoteDatee>((de, a) =>
        db
          .from('notes')
          .select('id, axe_id, texte, responsable, echeance, haute, statut, cree_le, maj_le')
          .order('id')
          .range(de, a),
      ),
      feuilleService.axes(),
      toutLire<Evenement>((de, a) =>
        db
          .from('journal')
          .select('id, horodatage, texte')
          .eq('important', true)
          .gte('horodatage', debut)
          .lt('horodatage', fin)
          .order('id')
          .range(de, a),
      ),
      toutLire<DetresseCourte>((de, a) =>
        db
          .from('detresses')
          .select('id, ouverte_le, close_le, resume')
          .gte('ouverte_le', debut)
          .lt('ouverte_le', fin)
          .order('ouverte_le')
          .range(de, a),
      ),
    ])
    return { vols, notes, axes, evenements, detresses }
  },
}
