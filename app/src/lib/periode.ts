// Périodes d'affichage, en jours UTC (« AAAA-MM-JJ ») : la salle travaille en Z.
export const VUES = { jour: 'Jour', semaine: 'Semaine', mois: 'Mois', periode: 'Période' } as const
export type Vue = keyof typeof VUES
export type Bornes = { du: string; au: string }

const JOUR = 86_400_000
export const JOURS_MAX = 366

const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`)
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
export const ajouterJours = (j: string, n: number) => iso(ms(j) + n * JOUR)
/** Lundi de la semaine du jour donné. */
const lundi = (j: string) => ajouterJours(j, -((new Date(ms(j)).getUTCDay() + 6) % 7))
const premierDuMois = (j: string, n = 0) => iso(Date.UTC(Number(j.slice(0, 4)), Number(j.slice(5, 7)) - 1 + n, 1))
export const nbJours = ({ du, au }: Bornes) => Math.round((ms(au) - ms(du)) / JOUR) + 1
/** Vraie date du calendrier (refuse « 2026-02-31 »). */
export const estJour = (j: string | null): j is string =>
  !!j && /^\d{4}-\d{2}-\d{2}$/.test(j) && !Number.isNaN(ms(j)) && iso(ms(j)) === j

/** Jour, semaine (lundi → dimanche) ou mois entier contenant `repere`. */
export function bornes(vue: Exclude<Vue, 'periode'>, repere: string): Bornes {
  if (vue === 'jour') return { du: repere, au: repere }
  if (vue === 'semaine') return { du: lundi(repere), au: ajouterJours(lundi(repere), 6) }
  return { du: premierDuMois(repere), au: ajouterJours(premierDuMois(repere, 1), -1) }
}

/** Repère de la période précédente (-1) ou suivante (1). */
export function decaler(vue: Exclude<Vue, 'periode'>, repere: string, sens: 1 | -1): string {
  if (vue === 'mois') return premierDuMois(repere, sens)
  return ajouterJours(repere, vue === 'jour' ? sens : 7 * sens)
}

export function erreurBornes({ du, au }: { du: string | null; au: string | null }): string | null {
  if (!estJour(du) || !estJour(au)) return 'Indiquez les deux dates de la période.'
  if (du > au) return 'La date de fin est avant la date de début.'
  if (nbJours({ du, au }) > JOURS_MAX) return 'Période limitée à un an.'
  return null
}

const jma = (j: string) => j.split('-').reverse().join('/')

export function libellePeriode(vue: Vue, { du, au }: Bornes): string {
  if (vue === 'mois')
    return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(ms(du))
  return du === au ? jma(du) : `${jma(du)} au ${jma(au)}`
}

export type Tranche = Bornes & { court: string }

/** Découpe pour les graphiques : par jour jusqu'à 31 jours, par semaine jusqu'à 6 mois, puis par mois. */
export function decouper(b: Bornes): { pas: 'jour' | 'semaine' | 'mois'; tranches: Tranche[] } {
  const n = nbJours(b)
  const pas = n <= 31 ? 'jour' : n <= 184 ? 'semaine' : 'mois'
  const tranches: Tranche[] = []
  for (let du = b.du; du <= b.au;) {
    const fin = bornes(pas, du).au
    const au = fin < b.au ? fin : b.au
    tranches.push({
      du,
      au,
      court: pas === 'mois' ? `${du.slice(5, 7)}/${du.slice(2, 4)}` : `${du.slice(8)}/${du.slice(5, 7)}`,
    })
    du = ajouterJours(au, 1)
  }
  return { pas, tranches }
}

/** Les 12 semaines entières finissant avec la période, sans dépasser la semaine en cours si la période la contient. */
export function douzeSemaines(b: Bornes, aujourdhui: string) {
  const fin = bornes('semaine', b.du <= aujourdhui && aujourdhui < b.au ? aujourdhui : b.au)
  const periode = { du: ajouterJours(fin.du, -77), au: fin.au }
  return { periode, semaines: decouper(periode).tranches }
}
