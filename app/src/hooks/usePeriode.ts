import { useSearchParams } from 'react-router-dom'
import { bornes, decaler, erreurBornes, estJour, VUES, type Bornes, type Vue } from '@/lib/periode'
import { jourUtc } from '@/services/vols.service'

/** La période est dans l'adresse : elle survit au rechargement et le lien se partage. */
export function usePeriode() {
  const [p, setP] = useSearchParams()
  const vueLue = p.get('vue')
  const vue: Vue = vueLue && Object.hasOwn(VUES, vueLue) ? (vueLue as Vue) : 'semaine'
  const jour = p.get('jour')
  const repere = estJour(jour) ? jour : jourUtc()
  const libre = vue === 'periode'
  const dates = libre ? { du: p.get('du') ?? '', au: p.get('au') ?? '' } : bornes(vue, repere)
  const aller = (champs: Record<string, string>) => setP(champs, { replace: true })
  // Le filtre d'état (page Vols) reste quand on change de dates, pas quand on change d'onglet.
  const etat = p.get('etat')
  const garder: Record<string, string> = etat ? { etat } : {}
  return {
    vue,
    dates,
    erreur: erreurBornes(dates),
    changerVue: (v: Vue) =>
      // Passer en période libre part des dates affichées ; revenir garde le début de la période.
      aller(v === 'periode' ? { vue: v, ...dates } : { vue: v, jour: libre && estJour(dates.du) ? dates.du : repere }),
    changerDates: (d: Partial<Bornes>) => aller({ vue, ...dates, ...d, ...garder }),
    decaler: libre ? undefined : (sens: 1 | -1) => aller({ vue, jour: decaler(vue, repere, sens), ...garder }),
    aujourdhui: () => aller({ vue, jour: jourUtc(), ...garder }),
  }
}
