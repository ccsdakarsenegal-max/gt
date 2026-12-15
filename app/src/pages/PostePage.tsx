import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import { QueryState, Skeleton } from '@/components/ui'
import { useDeconnexion, usePostes } from '@/hooks/useSalle'
import { ChangerMotDePasse } from '@/features/salle/ChangerMotDePasse'
import { MonPoste } from '@/features/salle/MonPoste'
import type { Moi } from '@/services/session.service'

export function PostePage() {
  const moi = useOutletContext<Moi>()
  const postes = usePostes()
  const navigate = useNavigate()
  const deconnexion = useDeconnexion()
  return (
    <div className="space-y-5">
      <h1 className="text-[28px] font-[650] tracking-[-0.02em]">Mon poste</h1>
      <QueryState query={postes} skeleton={<Skeleton className="h-64 rounded-card" />}>
        {(liste) => <MonPoste moi={moi} postes={liste} />}
      </QueryState>
      <ChangerMotDePasse />
      {/* Sur téléphone, Radios et la déconnexion ne sont pas dans les 5 onglets de la maquette : ils sont ici. */}
      <Link
        to="/radios"
        className="flex h-12 items-center rounded-card bg-surface px-4 text-sm font-semibold md:hidden"
      >
        Radios
      </Link>
      <button
        type="button"
        onClick={() => deconnexion.mutate(undefined, { onSettled: () => navigate('/connexion', { replace: true }) })}
        className="h-11 text-sm font-semibold text-text-muted underline md:hidden"
      >
        Se déconnecter
      </button>
    </div>
  )
}
