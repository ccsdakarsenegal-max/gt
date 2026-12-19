// Relève : le chef de salle sortant signe le compte rendu (les postes sont libérés par la base),
// l'entrant (une autre personne) en prend connaissance. Deux horodatages, rien ne se modifie ensuite.
import { AppError } from '@/lib/errors'
import { requireNeon, resultat } from '@/lib/neon'
import { heureZ, signature } from '@/lib/temps'
import type { Entree } from './journal.service'
import { etatPoste, type Poste } from './postes.service'
import type { Radio } from './radios.service'
import { depassement, estEnRetard, etatVol, type Vol } from './vols.service'

type Profil = { grade: string; nom_complet: string } | null
export type Releve = {
  id: string
  genere_le: string
  contenu: string
  sortant_id: string
  sortant: Profil
  entrant: Profil
  pris_connaissance_le: string | null
}

const ETAT = { libre: 'libre', armement: 'en armement', arme: 'armé', defaut: 'DÉFAUT' } as const
const RADIO = { non_verifiee: 'non vérifiée', ok: 'OK', panne: 'PANNE' } as const

/** « En l'air depuis 1403Z », « Retardé au 2026-12-20 »… : l'état du vol tel que l'entrant doit le reprendre. */
function etatReleve(v: Vol, maintenant: Date): string {
  const etat = etatVol(v, maintenant)
  const devie = v.arrivee_reelle ? ` vers ${v.arrivee_reelle}` : ''
  if (etat === 'escale') return `En escale ${v.escale} depuis ${heureZ(v.escale_le!)}`
  if (etat === 'en-l-air')
    return `${v.phase}${devie}, en l'air${v.decolle_le ? ` depuis ${heureZ(v.decolle_le)}` : ''}${depassement(v, maintenant) ? ' (H/ATT DÉPASSÉE)' : ''}`
  if (etat === 'atterri')
    return `Atterri${v.arrivee_reelle ? ` ${v.arrivee_reelle}` : ''}${v.atterri_le ? ` à ${heureZ(v.atterri_le)}` : ''}`
  if (v.phase === 'Retardé') return `Retardé${v.retard_motif ? ` (${v.retard_motif})` : ''}`
  return `${v.phase}${estEnRetard(v, maintenant) ? ' (RETARD)' : ''}`
}

/** Compte rendu texte de la vacation : postes, radios, vols suivis, points à suivre, événements importants. */
export function redigerReleve(
  d: { postes: Poste[]; radios: Radio[]; vols: Vol[]; journal: Entree[]; aSuivre: string },
  maintenant = new Date(),
) {
  const jour = maintenant.toISOString().slice(0, 10)
  const l: string[] = [`RELÈVE DU ${jour} À ${heureZ(maintenant)}`, '', 'POSTES']
  for (const p of d.postes) {
    const e = etatPoste(p)
    l.push(
      `- ${p.code} : ${ETAT[e]}${p.prise ? ` (${signature(p.prise.titulaire)})` : ''}${p.prise?.defaut_motif ? ` — ${p.prise.defaut_motif}` : ''}`,
    )
  }
  l.push('', 'RADIOS')
  for (const r of d.radios) l.push(`- ${r.code} : ${RADIO[r.etat]}${r.observation ? ` — ${r.observation}` : ''}`)
  l.push('', `VOLS SUIVIS (${d.vols.length})`)
  for (const v of d.vols)
    l.push(
      `- ${v.jour === jour ? '' : `${v.jour} `}${v.h_dep.slice(0, 5).replace(':', '')}Z ${v.indicatif} ${v.depart}→${v.arrivee} : ${etatReleve(v, maintenant)} · FPL ${v.fpl}`,
    )
  if (!d.vols.length) l.push('- aucun')
  l.push('', 'POINTS À SUIVRE', d.aSuivre.trim() || '- néant')
  const importants = d.journal.filter((e) => e.important && e.horodatage.startsWith(jour))
  l.push('', `ÉVÉNEMENTS IMPORTANTS DU JOUR (${importants.length})`)
  for (const e of [...importants].reverse()) l.push(`- ${heureZ(e.horodatage)} ${e.texte}`)
  if (!importants.length) l.push('- néant')
  return l.join('\n')
}

export const releveService = {
  async recentes(): Promise<Releve[]> {
    return resultat<Releve[]>(
      requireNeon()
        .from('releves')
        .select(
          'id, genere_le, contenu, sortant_id, pris_connaissance_le, sortant:profils!releves_sortant_id_fkey(grade, nom_complet), entrant:profils!releves_entrant_id_fkey(grade, nom_complet)',
        )
        .order('genere_le', { ascending: false })
        .limit(10),
    )
  },

  async signer(contenu: string) {
    await resultat<unknown>(requireNeon().from('releves').insert({ contenu }))
  },

  async prendreConnaissance(id: string) {
    const lignes = await resultat<{ id: string }[]>(
      requireNeon()
        .from('releves')
        .update({ pris_connaissance_le: new Date().toISOString() })
        .eq('id', id)
        .select('id'),
    )
    if (!lignes?.length) throw new AppError('Relève déjà prise en compte. Actualisez.', 'introuvable')
  },
}
