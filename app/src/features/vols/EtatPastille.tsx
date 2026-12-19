import { Pastille } from '@/features/salle/Pastille'
import { duree } from '@/lib/temps'
import { depassement, etatVol, retardDepart, type Vol } from '@/services/vols.service'

/** État du vol en un mot (et alerte à traiter) : rouge = retard ou action requise, vert = terminé en ordre. */
export function EtatPastille({ v, maintenant }: { v: Vol; maintenant: Date }) {
  const depasse = depassement(v, maintenant)
  const retard = retardDepart(v, maintenant)
  switch (etatVol(v, maintenant)) {
    case 'prevu':
      return <Pastille>Prévu</Pastille>
    case 'retarde':
      return (
        <Pastille ton="rouge">
          {v.phase === 'Retardé' ? 'Retardé' : 'Retard'}
          {retard > 0 && ` ${duree(retard)}`}
        </Pastille>
      )
    case 'en-l-air':
      return (
        <>
          {v.phase === 'Dérouté' && <Pastille ton="rouge">Dérouté</Pastille>}
          {depasse > 0 && <Pastille ton="rouge">H/ATT + {duree(depasse)}</Pastille>}
          <Pastille ton="noir">En l'air</Pastille>
        </>
      )
    case 'escale':
      return <Pastille ton="noir">En escale {v.escale}</Pastille>
    case 'atterri':
      return <Pastille ton="vert">Atterri</Pastille>
    case 'annule':
      return <Pastille>Annulé</Pastille>
  }
}
