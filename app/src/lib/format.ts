const fcfa = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
const date = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })

export const formatFcfa = (n: number) => `${fcfa.format(n)} FCFA`
export const formatEur = (n: number) => eur.format(n)
export const formatDate = (d: string | Date) => date.format(typeof d === 'string' ? new Date(d) : d)
