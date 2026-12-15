// Vols du jour. Jamais supprimés : phase « Annulé ». Chaque création / changement de phase
// est écrit en main courante par la base.
import { AppError } from '@/lib/errors'
import { requireNeon, resultat } from '@/lib/neon'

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
}
export type NouveauVol = Pick<
  Vol,
  'escadron' | 'tag' | 'indicatif' | 'immatriculation' | 'aeronef' | 'mission' | 'depart' | 'arrivee' | 'h_dep'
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

/** Retard : toujours « À venir » 15 min après l'H/DEP (heure UTC du jour du vol). */
export function estEnRetard(v: Pick<Vol, 'jour' | 'h_dep' | 'phase'>, maintenant = new Date()): boolean {
  if (v.phase === 'Retardé') return true
  if (v.phase !== 'À venir') return false
  const dep = Date.parse(`${v.jour}T${v.h_dep.slice(0, 5)}:00Z`)
  return maintenant.getTime() > dep + 15 * 60_000
}

export function validerVol(v: NouveauVol): Partial<Record<keyof NouveauVol, string>> {
  const e: Partial<Record<keyof NouveauVol, string>> = {}
  if (v.indicatif.trim().length < 2) e.indicatif = 'Indicatif requis.'
  if (!/^[A-Z]{4}$/.test(v.depart)) e.depart = 'Code OACI (4 lettres).'
  if (!/^[A-Z]{4}$/.test(v.arrivee)) e.arrivee = 'Code OACI (4 lettres).'
  if (v.immatriculation.trim().length < 2) e.immatriculation = 'Immatriculation requise.'
  if (!normaliserHeure(v.h_dep)) e.h_dep = 'Heure HHMM (UTC).'
  if (!normaliserHeure(v.h_att)) e.h_att = 'Heure HHMM (UTC).'
  return e
}

export const volsService = {
  async duJour(jour = jourUtc()): Promise<Vol[]> {
    return resultat<Vol[]>(requireNeon().from('vols').select('*').eq('jour', jour).order('h_dep'))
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
          jour: jourUtc(),
        }),
    )
  },

  async modifier(id: string, champs: Partial<Pick<Vol, 'phase' | 'fpl'>>) {
    await resultat<unknown>(requireNeon().from('vols').update(champs).eq('id', id))
  },
}
