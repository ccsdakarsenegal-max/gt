import { Navigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { Skeleton } from '@/components/ui'
import { Comptes, type FiltreStatut } from '@/features/admin/Comptes'
import { Escadrons } from '@/features/admin/Escadrons'
import { Historique } from '@/features/admin/Historique'
import { Invitations } from '@/features/admin/Invitations'
import { PostesTenus } from '@/features/admin/PostesTenus'
import { useComptes } from '@/hooks/useAdmin'
import { usePostes } from '@/hooks/useSalle'
import { cn } from '@/lib/cn'
import type { Moi } from '@/services/session.service'

const ONGLETS = [
  ['comptes', 'Comptes'],
  ['invitations', 'Invitations'],
  ['postes', 'Postes'],
  ['escadrons', 'Escadrons'],
  ['historique', 'Historique'],
] as const
type Onglet = (typeof ONGLETS)[number][0]

function Indicateur({
  valeur,
  libelle,
  alerte = false,
  onClick,
}: {
  valeur: string | undefined
  libelle: string
  alerte?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'souleve flex min-h-20 flex-col justify-center rounded-card px-3 py-3 text-left md:px-5',
        alerte ? 'bg-danger-soft text-danger-text shadow-[inset_0_0_0_1.5px_var(--color-danger)]' : 'bg-surface',
      )}
    >
      {valeur === undefined ? (
        <Skeleton className="h-8 w-10" />
      ) : (
        <span className="font-mono text-2xl font-bold tabular-nums">{valeur}</span>
      )}
      <span className={cn('text-xs font-semibold', !alerte && 'text-text-muted')}>{libelle}</span>
    </button>
  )
}

export function AdminPage() {
  const moi = useOutletContext<Moi>()
  return moi.role === 'admin' ? <Administration moi={moi} /> : <Navigate to="/" replace />
}

function Administration({ moi }: { moi: Moi }) {
  const comptes = useComptes()
  const postes = usePostes()
  // Onglet et filtre dans l'adresse : « Précédent » retrouve le même écran.
  const [params, setParams] = useSearchParams()
  const onglet = ONGLETS.find(([o]) => o === params.get('onglet'))?.[0] ?? 'comptes'
  const statut = (['en_attente', 'actif', 'desactive'] as const).find((s) => s === params.get('statut')) ?? 'tous'
  const aller = (o: Onglet, s: FiltreStatut = 'tous') => setParams({ onglet: o, ...(s !== 'tous' && { statut: s }) })

  const compter = (s: FiltreStatut) => comptes.data?.filter((c) => c.statut === s).length
  const enAttente = compter('en_attente')

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-[650] tracking-[-0.02em]">Administration</h1>

      <div className="grid grid-cols-3 gap-2 md:gap-3">
        <Indicateur
          valeur={enAttente?.toString()}
          libelle="Demandes en attente"
          alerte={!!enAttente}
          onClick={() => aller('comptes', 'en_attente')}
        />
        <Indicateur
          valeur={compter('actif')?.toString()}
          libelle="Comptes actifs"
          onClick={() => aller('comptes', 'actif')}
        />
        <Indicateur
          valeur={postes.data && `${postes.data.filter((p) => p.prise).length}/${postes.data.length}`}
          libelle="Postes tenus"
          onClick={() => aller('postes')}
        />
      </div>

      <nav
        aria-label="Sections d'administration"
        className="grid grid-cols-6 gap-1 rounded-card bg-surface p-1 md:grid-cols-5"
      >
        {ONGLETS.map(([o, nom], i) => (
          <button
            key={o}
            type="button"
            aria-current={o === onglet ? 'page' : undefined}
            onClick={() => aller(o)}
            className={cn(
              'h-11 min-w-0 rounded-control text-[13px] font-semibold md:col-span-1 md:text-sm',
              i < 3 ? 'col-span-2' : 'col-span-3', // téléphone : 3 onglets puis 2
              o === onglet ? 'bg-brand text-brand-foreground' : 'text-text-soft hover:bg-muted',
            )}
          >
            {nom}
          </button>
        ))}
      </nav>

      {onglet === 'comptes' && <Comptes moiId={moi.id} statut={statut} onStatut={(s) => aller('comptes', s)} />}
      {onglet === 'invitations' && <Invitations />}
      {onglet === 'postes' && <PostesTenus moiId={moi.id} />}
      {onglet === 'escadrons' && <Escadrons />}
      {onglet === 'historique' && <Historique />}
    </div>
  )
}
