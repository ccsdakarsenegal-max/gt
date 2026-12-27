// Suivi des vols. Jamais supprimés : phase « Annulé ». Les transitions, les heures réelles, la main courante
// et l'historique sont contrôlés et écrits par la base (migration 008) ; ici on prépare et on affiche.
import { AppError } from '@/lib/errors'
import { requireNeon, resultat, toutLire } from '@/lib/neon'
import type { Bornes } from '@/lib/periode'

export const ESCADRONS = ['TRANSPORT', 'CHASSE', 'BAT', 'BET', 'BAL', 'BAK', 'GND', 'Autre'] as const
export const FPL = ['Reçu', 'Vérifié', 'Clos'] as const
export const PHASES = ['À venir', 'Retardé', 'Décollé', 'Dérouté', 'Atterri', 'Annulé'] as const
export const TAGS = ['', 'EVASAN', 'SAR', 'QRA', 'Entraînement'] as const

export type Vol = {
  id: string
  jour: string
  escadron: string
  tag: string
  indicatif: string
  immatriculation: string
  aeronef: string
  mission: string
  depart: string
  arrivee: string
  h_dep: string
  h_att: string | null
  fpl: (typeof FPL)[number]
  phase: (typeof PHASES)[number]
  decolle_le: string | null
  atterri_le: string | null
  /** Premier départ prévu, gardé quand le vol est reporté. */
  dep_initial: string | null
  retard_motif: string
  /** Terrain d'arrivée réel s'il diffère de `arrivee` (déroutement, arrêt à l'escale). */
  arrivee_reelle: string
  /** Dernière escale. Au sol tant que `reparti_le` est vide. */
  escale: string | null
  escale_le: string | null
  reparti_le: string | null
  escales_s: number
  maj_le: string
}
export type NouveauVol = Pick<
  Vol,
  'jour' | 'escadron' | 'tag' | 'indicatif' | 'immatriculation' | 'aeronef' | 'mission' | 'depart' | 'arrivee' | 'h_dep'
> & { h_att: string }

export const jourUtc = (d = new Date()) => d.toISOString().slice(0, 10)

/** « 1350 » ou « 13:50 » → « 13:50 » ; null si invalide. */
export function normaliserHeure(h: string): string | null {
  const m = h
    .trim()
    .replace(/z$/i, '')
    .match(/^([01]\d|2[0-3]):?([0-5]\d)$/)
  return m ? `${m[1]}:${m[2]}` : null
}

const MIN = 60_000
const JOUR = 86_400_000
const zulu = (jour: string, h: string) => Date.parse(`${jour}T${h.slice(0, 5)}:00Z`)

/** Retard : toujours « À venir » 15 min après l'H/DEP (heure UTC du jour du vol), ou reporté. */
export function estEnRetard(v: Pick<Vol, 'jour' | 'h_dep' | 'phase'>, maintenant = new Date()): boolean {
  if (v.phase === 'Retardé') return true
  if (v.phase !== 'À venir') return false
  return maintenant.getTime() > zulu(v.jour, v.h_dep) + 15 * MIN
}

/** État de suivi : chaque vol est dans un seul état, donc la somme des compteurs = le nombre de vols. */
export const ETATS = {
  prevu: 'Prévus',
  retarde: 'Retardés',
  'en-l-air': "En l'air",
  escale: 'En escale',
  atterri: 'Atterris',
  annule: 'Annulés',
} as const
export type EtatVol = keyof typeof ETATS

export function etatVol(v: Vol, maintenant = new Date()): EtatVol {
  if (v.phase === 'Atterri') return 'atterri'
  if (v.phase === 'Annulé') return 'annule'
  if (v.phase === 'Décollé' && v.escale_le && !v.reparti_le) return 'escale'
  if (v.phase === 'Décollé' || v.phase === 'Dérouté') return 'en-l-air'
  return estEnRetard(v, maintenant) ? 'retarde' : 'prevu'
}

export function compterEtats(vols: Vol[], maintenant = new Date()): Record<EtatVol, number> {
  const n: Record<EtatVol, number> = { prevu: 0, retarde: 0, 'en-l-air': 0, escale: 0, atterri: 0, annule: 0 }
  for (const v of vols) n[etatVol(v, maintenant)]++
  return n
}

/** Arrivée prévue (ms) : une H/ATT plus petite que l'H/DEP est le lendemain. */
export function arriveePrevue(v: Pick<Vol, 'jour' | 'h_dep' | 'h_att'>): number | null {
  if (!v.h_att) return null
  const att = zulu(v.jour, v.h_att)
  return att < zulu(v.jour, v.h_dep) ? att + JOUR : att
}

/** Minutes de dépassement de l'H/ATT d'un vol en l'air (0 sinon). */
export function depassement(v: Vol, maintenant = new Date()): number {
  const att = arriveePrevue(v)
  if (att === null || etatVol(v, maintenant) !== 'en-l-air') return 0
  return Math.max(0, Math.floor((maintenant.getTime() - att) / MIN))
}

/** Minutes de retard au départ : sur l'heure prévue si le vol n'est pas encore parti (0 si elle n'est pas passée). */
export const retardDepart = (v: Vol, maintenant = new Date()) =>
  Math.max(0, Math.floor((maintenant.getTime() - zulu(v.jour, v.h_dep)) / MIN))

/** Temps de vol en minutes, escales au sol déduites. null si l'heure réelle de décollage est inconnue. */
export function tempsDeVol(v: Vol, maintenant = new Date()): number | null {
  const etat = etatVol(v, maintenant)
  if (!v.decolle_le || etat === 'annule') return null
  const fin = etat === 'atterri' ? v.atterri_le : etat === 'escale' ? v.escale_le : null
  const ms = (fin ? Date.parse(fin) : maintenant.getTime()) - Date.parse(v.decolle_le) - v.escales_s * 1000
  return Math.max(0, Math.floor(ms / MIN))
}

/** Temps de vol cumulé des vols atterris. Sans les deux heures réelles, un vol est compté à part, jamais estimé. */
export function tempsTotal(vols: Vol[]) {
  const atterris = vols.filter((v) => v.phase === 'Atterri')
  const connus = atterris.filter((v) => v.decolle_le && v.atterri_le)
  return {
    minutes: connus.reduce((s, v) => s + (tempsDeVol(v) ?? 0), 0),
    sansHeures: atterris.length - connus.length,
  }
}

/** Vols regroupés par jour, le plus récent d'abord ; dans un jour, par heure de départ. */
export function parJour(vols: Vol[]): [string, Vol[]][] {
  const jours = new Map<string, Vol[]>()
  for (const v of [...vols].sort((a, b) => b.jour.localeCompare(a.jour) || a.h_dep.localeCompare(b.h_dep)))
    jours.set(v.jour, [...(jours.get(v.jour) ?? []), v])
  return [...jours]
}

/** À traiter d'abord : vols actifs par heure de départ, puis vols terminés. */
export function trierVols(vols: Vol[]): Vol[] {
  const fini = (v: Vol) => Number(v.phase === 'Atterri' || v.phase === 'Annulé')
  return [...vols].sort((a, b) => fini(a) - fini(b) || zulu(a.jour, a.h_dep) - zulu(b.jour, b.h_dep))
}

// ---- Actions de suivi ----
export type Action =
  'decoller' | 'retarder' | 'annuler' | 'atterrir' | 'escale' | 'derouter' | 'reviser' | 'redecoller' | 'terminer'

/** Actions proposées selon l'état ; la première est l'étape suivante normale. La base refuse toutes les autres. */
export function actionsPossibles(v: Vol, maintenant = new Date()): Action[] {
  switch (etatVol(v, maintenant)) {
    case 'prevu':
    case 'retarde':
      return ['decoller', 'retarder', 'annuler']
    case 'en-l-air':
      return v.phase === 'Dérouté' ? ['atterrir', 'reviser'] : ['atterrir', 'escale', 'derouter', 'reviser']
    case 'escale':
      return ['redecoller', 'terminer']
    default:
      return []
  }
}

/** Saisie d'une action. `heure` (ISO) : heure réelle saisie ; absente = heure du serveur. */
export type Saisie = { heure?: string; terrain?: string; jour?: string; h_dep?: string; h_att?: string; motif?: string }

/** Champs envoyés à la base pour une action ; lève une AppError si la saisie est invalide. */
export function champsAction(v: Vol, action: Action, s: Saisie = {}): Partial<Vol> {
  // Sans heure saisie, c'est celle du serveur : la base la pose (phases), ou lit « now » (escale).
  const { heure } = s
  const terrain = (s.terrain ?? '').trim().toUpperCase()
  const exigerTerrain = () => {
    if (!/^[A-Z]{4}$/.test(terrain)) throw new AppError('Terrain : code OACI (4 lettres).', 'vol')
    return terrain
  }
  const exigerHeure = (h: string | undefined, nom: string) => {
    const n = normaliserHeure(h ?? '')
    if (!n) throw new AppError(`${nom} : heure HHMM (UTC).`, 'vol')
    return n
  }
  switch (action) {
    case 'decoller':
      return { phase: 'Décollé', ...(heure && { decolle_le: heure }) }
    case 'atterrir':
      return { phase: 'Atterri', ...(heure && { atterri_le: heure }) }
    case 'terminer':
      return { phase: 'Atterri' }
    case 'annuler':
      return { phase: 'Annulé' }
    case 'escale':
      return { escale: exigerTerrain(), escale_le: heure ?? 'now' }
    case 'redecoller':
      return { reparti_le: heure ?? 'now' }
    case 'reviser': {
      const h_att = exigerHeure(s.h_att, 'H/ATT')
      if (h_att === v.h_att?.slice(0, 5)) throw new AppError("L'H/ATT n'a pas changé.", 'vol')
      return { h_att }
    }
    case 'derouter':
      return { phase: 'Dérouté', arrivee_reelle: exigerTerrain(), h_att: exigerHeure(s.h_att, 'H/ATT') }
    case 'retarder': {
      const jour = s.jour ?? ''
      if (!/^\d{4}-\d{2}-\d{2}$/.test(jour)) throw new AppError('Nouvelle date requise.', 'vol')
      const h_dep = exigerHeure(s.h_dep, 'H/DEP')
      const inchange = jour === v.jour && h_dep === v.h_dep.slice(0, 5)
      if (inchange && v.phase === 'Retardé') throw new AppError("Le départ n'a pas changé.", 'vol')
      return {
        phase: 'Retardé',
        jour,
        h_dep,
        h_att: exigerHeure(s.h_att, 'H/ATT'),
        retard_motif: (s.motif ?? '').trim(),
      }
    }
  }
}

export type LigneHistorique = {
  id: number
  horodatage: string
  texte: string
  avant: unknown
  corrige_id: number | null
  auteur: { grade: string; nom_complet: string } | null
}

/** Dernière action encore corrigeable (ni création, ni FPL, ni déjà corrigée). */
export function derniereAction(h: LigneHistorique[]): LigneHistorique | undefined {
  const corrigees = new Set(h.map((l) => l.corrige_id))
  return h.filter((l) => l.avant && !corrigees.has(l.id)).sort((a, b) => b.id - a.id)[0]
}

export function validerVol(v: NouveauVol): Partial<Record<keyof NouveauVol, string>> {
  const e: Partial<Record<keyof NouveauVol, string>> = {}
  if (v.indicatif.trim().length < 2) e.indicatif = 'Indicatif requis.'
  if (!/^[A-Z]{4}$/.test(v.depart)) e.depart = 'Code OACI (4 lettres).'
  if (!/^[A-Z]{4}$/.test(v.arrivee)) e.arrivee = 'Code OACI (4 lettres).'
  if (v.immatriculation.trim().length < 2) e.immatriculation = 'Immatriculation requise.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.jour)) e.jour = 'Date requise.'
  if (!normaliserHeure(v.h_dep)) e.h_dep = 'Heure HHMM (UTC).'
  if (!normaliserHeure(v.h_att)) e.h_att = 'Heure HHMM (UTC).'
  return e
}

export const volsService = {
  /** Vols du jour + tout vol non terminé, quel que soit son jour (vue `vols_suivis`, heure du serveur). */
  async suivis(): Promise<Vol[]> {
    return trierVols(await resultat<Vol[]>(requireNeon().from('vols_suivis').select('*')))
  },

  /** Tous les vols prévus entre deux jours inclus, terminés et annulés compris. */
  async periode(b: Bornes): Promise<Vol[]> {
    return toutLire<Vol>((de, a) =>
      requireNeon()
        .from('vols')
        .select('*')
        .gte('jour', b.du)
        .lte('jour', b.au)
        .order('jour')
        .order('h_dep')
        .order('id')
        .range(de, a),
    )
  },

  async historique(volId: string): Promise<LigneHistorique[]> {
    return resultat<LigneHistorique[]>(
      requireNeon()
        .from('vols_historique')
        .select('id, horodatage, texte, avant, corrige_id, auteur:profils(grade, nom_complet)')
        .eq('vol_id', volId)
        .order('id', { ascending: false }),
    )
  },

  async creer(v: NouveauVol) {
    const h = normaliserHeure(v.h_dep)
    const ha = normaliserHeure(v.h_att)
    if (!h || !ha || Object.keys(validerVol(v)).length) throw new AppError('Vol incomplet.', 'vol')
    await resultat<unknown>(
      requireNeon()
        .from('vols')
        .insert({
          ...v,
          indicatif: v.indicatif.trim().toUpperCase(),
          immatriculation: v.immatriculation.trim().toUpperCase(),
          h_dep: h,
          h_att: ha,
        }),
    )
  },

  async agir(v: Vol, action: Action, saisie?: Saisie) {
    // maj_le : si un collègue a agi depuis l'affichage, aucune ligne n'est touchée et on prévient.
    const lignes = await resultat<{ id: string }[]>(
      requireNeon()
        .from('vols')
        .update(champsAction(v, action, saisie))
        .eq('id', v.id)
        .eq('maj_le', v.maj_le)
        .select('id'),
    )
    if (!lignes?.length) throw new AppError("Ce vol vient d'être modifié par un collègue. Vérifiez son état.", 'vol')
  },

  async changerFpl(id: string, fpl: Vol['fpl']) {
    await resultat<unknown>(requireNeon().from('vols').update({ fpl }).eq('id', id))
  },

  /** Annule la dernière action (clic erroné) ; la base garde l'action et sa correction dans l'historique. */
  async corriger(actionId: number, motif: string) {
    if (motif.trim().length < 3) throw new AppError('Indiquez le motif de la correction.', 'motif')
    await resultat<unknown>(requireNeon().rpc('corriger_vol', { p_action: actionId, p_motif: motif.trim() }))
  },
}
