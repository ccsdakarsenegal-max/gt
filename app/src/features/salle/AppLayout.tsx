import { useEffect, useState } from 'react'
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { ErrorState, Skeleton } from '@/components/ui'
import { cn } from '@/lib/cn'
import { heureZ } from '@/lib/temps'
import { useDeconnexion, useDetresses, useMoi } from '@/hooks/useSalle'

const ONGLETS = [
  ['/', 'Tableau'],
  ['/vols', 'Vols'],
  ['/radios', 'Radios'],
  ['/journal', 'Main courante'],
  ['/releve', 'Relève'],
] as const

function Horloge() {
  const [t, setT] = useState(() => heureZ())
  useEffect(() => {
    const i = setInterval(() => setT(heureZ()), 5_000)
    return () => clearInterval(i)
  }, [])
  return <span className="font-mono text-sm font-semibold tabular-nums">{t}</span>
}

/** Cadre des écrans connectés : en-tête, onglets (en bas sur téléphone), garde de session. */
export function AppLayout() {
  const moi = useMoi()
  const navigate = useNavigate()
  const deconnexion = useDeconnexion()
  const detresses = useDetresses()
  const enDetresse = detresses.data?.find((d) => !d.close_le)

  if (moi.isPending)
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-4" role="status" aria-label="Chargement">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  if (moi.isError) return <ErrorState error={moi.error} onRetry={() => moi.refetch()} retrying={moi.isFetching} />
  if (!moi.data) return <Navigate to="/connexion" replace />

  const onglets = moi.data.role === 'admin' ? [...ONGLETS, ['/admin', 'Comptes'] as const] : ONGLETS
  const lien = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex h-11 items-center justify-center rounded-control px-3 text-sm font-semibold transition',
      isActive ? 'bg-brand text-brand-foreground' : 'text-text-muted hover:bg-muted hover:text-text',
    )

  return (
    <div className="min-h-dvh pb-[calc(76px+env(safe-area-inset-bottom))] md:pb-0">
      <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
          <div
            aria-hidden
            className="grid size-8 place-items-center rounded-[9px] bg-brand font-mono text-xs font-bold text-brand-foreground"
          >
            C
          </div>
          <span className="font-[650]">Cidolfus</span>
          <nav aria-label="Navigation principale" className="ml-4 hidden gap-1 md:flex">
            {onglets.map(([to, nom]) => (
              <NavLink key={to} to={to} end className={lien}>
                {nom}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <NavLink
              to="/detresse"
              className="flex h-11 items-center rounded-control bg-danger px-3 text-sm font-bold tracking-wide text-white hover:brightness-110"
            >
              DÉTRESSE
            </NavLink>
            <Horloge />
            <span className="hidden text-sm text-text-muted sm:inline">
              {moi.data.grade} {moi.data.nomComplet}
            </span>
            <button
              type="button"
              onClick={() =>
                deconnexion.mutate(undefined, { onSettled: () => navigate('/connexion', { replace: true }) })
              }
              className="h-11 rounded-control px-3 text-sm font-semibold hover:bg-muted"
            >
              Quitter
            </button>
          </div>
        </div>
      </header>

      {enDetresse && (
        <NavLink
          to="/detresse"
          role="alert"
          className="block bg-danger px-4 py-2.5 text-center text-sm font-bold text-white"
        >
          DÉTRESSE EN COURS depuis {heureZ(enDetresse.ouverte_le)} — ouvrir la check-list
        </NavLink>
      )}
      <main className="mx-auto max-w-5xl px-4 py-5">
        <Outlet context={moi.data} />
      </main>

      <nav
        aria-label="Navigation principale"
        className={cn(
          'fixed inset-x-0 bottom-0 z-20 grid gap-1 bg-surface px-2 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] shadow-[0_-1px_0_var(--color-border)] md:hidden',
          onglets.length > 5 ? 'grid-cols-6' : 'grid-cols-5',
        )}
      >
        {onglets.map(([to, nom]) => (
          <NavLink key={to} to={to} end className={(s) => cn(lien(s), 'px-0.5 text-[12px]')}>
            {nom === 'Main courante' ? 'Journal' : nom}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
