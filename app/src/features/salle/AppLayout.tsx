import { useEffect, useRef, useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ErrorState, Skeleton } from '@/components/ui'
import { cn } from '@/lib/cn'
import { heureZ } from '@/lib/temps'
import { useDeconnexion, useDetresses, useMoi, usePostes, usePrefetch } from '@/hooks/useSalle'
import { useDemandesEnAttente } from '@/hooks/useAdmin'
import { useReveal } from '@/hooks/useReveal'
import { ICONES } from './Icones'

type Lien = { to: string; nom: string; court: string; icone: keyof typeof ICONES; mobile: boolean }

// Ordre et libellés de la maquette (Main / M-Onglets). « Administration » s'ajoute pour l'administrateur.
const LIENS: Lien[] = [
  { to: '/', nom: 'Tableau de bord', court: 'Tableau', icone: 'tableau', mobile: true },
  { to: '/poste', nom: 'Mon poste', court: 'Poste', icone: 'poste', mobile: true },
  { to: '/vols', nom: 'Suivi des vols', court: 'Vols', icone: 'vols', mobile: true },
  { to: '/radios', nom: 'Radios', court: 'Radios', icone: 'radios', mobile: false },
  { to: '/journal', nom: 'Main courante', court: 'Journal', icone: 'journal', mobile: true },
  { to: '/releve', nom: 'Relève', court: 'Relève', icone: 'releve', mobile: true },
  { to: '/briefing', nom: 'Briefing', court: 'Briefing', icone: 'journal', mobile: false },
  { to: '/feuille', nom: 'Feuille de route', court: 'Feuille', icone: 'poste', mobile: false },
  { to: '/rapport', nom: 'Rapport', court: 'Rapport', icone: 'tableau', mobile: false },
]
const ADMINISTRATION: Lien = { to: '/admin', nom: 'Administration', court: 'Admin', icone: 'comptes', mobile: true }

const heure = (fuseau: string, d: Date) =>
  new Intl.DateTimeFormat('fr-FR', { timeZone: fuseau, hour: '2-digit', minute: '2-digit' }).format(d)

function Horloges() {
  const [d, setD] = useState(() => new Date())
  useEffect(() => {
    const i = setInterval(() => setD(new Date()), 5_000)
    return () => clearInterval(i)
  }, [])
  const z = heureZ(d)
  const utc = `${z.slice(0, 2)}:${z.slice(2, 4)}Z`
  return (
    <div className="flex gap-[18px] font-mono text-[13px] font-semibold tabular-nums">
      <span>
        <span className="font-normal text-text-muted">UTC </span>
        {utc}
      </span>
      <span className="hidden md:inline">
        <span className="font-normal text-text-muted">Paris </span>
        {heure('Europe/Paris', d)}
      </span>
      <span className="hidden md:inline">
        <span className="font-normal text-text-muted">Récife </span>
        {heure('America/Recife', d)}
      </span>
    </div>
  )
}

/** Demandes d'accès à traiter : rouge = action requise. */
function BadgeDemandes({ nombre, className }: { nombre: number; className?: string }) {
  if (!nombre) return null
  return (
    <span
      className={cn(
        'grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1.5 text-[11px] font-bold text-white tabular-nums',
        className,
      )}
    >
      <span aria-hidden>{nombre}</span>
      <span className="sr-only">
        {nombre} demande{nombre > 1 ? 's' : ''} d'accès en attente
      </span>
    </span>
  )
}

/** Cadre des écrans connectés (maquette Main) : en-tête 64 px, barre latérale 240 px, onglets en bas sur téléphone. */
export function AppLayout() {
  const moi = useMoi()
  const navigate = useNavigate()
  const deconnexion = useDeconnexion()
  const detresses = useDetresses()
  const postes = usePostes()
  const demandes = useDemandesEnAttente(moi.data?.role === 'admin')
  const enDetresse = detresses.data?.find((d) => !d.close_le)
  const precharger = usePrefetch()
  const { pathname } = useLocation()
  const contenu = useRef<HTMLDivElement>(null)
  useReveal(contenu, [pathname, !!moi.data])

  if (moi.isPending)
    return (
      <div className="space-y-4 p-4" role="status" aria-label="Chargement">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  if (moi.isError) return <ErrorState error={moi.error} onRetry={() => moi.refetch()} retrying={moi.isFetching} />
  if (!moi.data) return <Navigate to="/connexion" replace />

  const liens = moi.data.role === 'admin' ? [...LIENS, ADMINISTRATION] : LIENS
  const monPoste = postes.data?.find((p) => p.prise?.profil_id === moi.data!.id)?.code
  const quitter = () => deconnexion.mutate(undefined, { onSettled: () => navigate('/connexion', { replace: true }) })

  return (
    <div className="flex min-h-dvh flex-col bg-bg pb-[calc(84px+env(safe-area-inset-bottom))] md:pb-0">
      <header className="print:hidden sticky top-0 z-20 flex h-16 items-center gap-2.5 bg-surface px-4 md:gap-5 md:px-6">
        <div
          aria-hidden
          className="grid size-8 place-items-center rounded-[9px] bg-brand font-mono text-xs font-bold text-brand-foreground"
        >
          C
        </div>
        <div className="hidden text-sm font-semibold md:block">Cidolfus</div>
        <Horloges />
        <div className="flex-1" />
        <div className="hidden text-right text-[13px] leading-[1.3] md:block">
          <div className="font-semibold">
            {moi.data.grade} {moi.data.nomComplet}
          </div>
          <div className="text-text-muted">{monPoste ? `Poste ${monPoste}` : 'Sans poste'}</div>
        </div>
        <NavLink
          to="/detresse"
          className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-brand px-3.5 text-xs font-bold hover:bg-brand-hover tracking-[0.08em] text-brand-foreground md:h-10 md:gap-2.5 md:px-[18px] md:text-[13px]"
        >
          <span aria-hidden className={cn('size-[7px] rounded-full bg-white md:size-2', enDetresse && 'battement')} />
          DÉTRESSE
        </NavLink>
      </header>

      {enDetresse && (
        <NavLink
          to="/detresse"
          role="alert"
          className="print:hidden flex items-center justify-center gap-2 bg-danger px-4 py-2.5 text-center text-sm font-bold text-white hover:brightness-110"
        >
          <span aria-hidden className="battement size-2 shrink-0 rounded-full bg-white" />
          DÉTRESSE EN COURS depuis {heureZ(enDetresse.ouverte_le)} — ouvrir la check-list
        </NavLink>
      )}

      <div className="flex flex-1">
        <nav
          aria-label="Navigation principale"
          className="print:hidden sticky top-16 hidden h-[calc(100dvh-64px)] w-60 shrink-0 flex-col gap-0.5 bg-surface px-3 py-5 md:flex"
        >
          {liens.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end
              onMouseEnter={() => precharger(l.to)}
              onFocus={() => precharger(l.to)}
              className={({ isActive }) =>
                cn(
                  'flex h-10 items-center gap-3 rounded-[10px] px-3 text-sm font-medium transition',
                  isActive ? 'bg-brand text-brand-foreground' : 'text-text-soft hover:bg-muted',
                )
              }
            >
              {ICONES[l.icone]()}
              {l.nom}
              {l.to === '/admin' && <BadgeDemandes nombre={demandes} className="ml-auto" />}
            </NavLink>
          ))}
          <div className="flex-1" />
          <button
            type="button"
            onClick={quitter}
            className="flex h-10 items-center rounded-[10px] px-3 text-left text-sm font-medium text-text-soft hover:bg-muted"
          >
            Se déconnecter
          </button>
        </nav>

        <main className="min-w-0 flex-1 px-4 py-5 md:px-10 md:pt-8 md:pb-12 print:p-0">
          <div ref={contenu} className="max-w-[1180px]">
            <Outlet context={moi.data} />
          </div>
        </main>
      </div>

      <nav
        aria-label="Navigation principale"
        className="print:hidden fixed inset-x-0 bottom-0 z-20 flex bg-surface px-1 pb-[max(20px,env(safe-area-inset-bottom))] border-t border-border-strong md:hidden"
      >
        {liens
          .filter((l) => l.mobile)
          .map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end
              className={({ isActive }) =>
                cn(
                  'relative flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px]',
                  isActive ? 'font-[650] text-text' : 'font-medium text-text-faint',
                )
              }
            >
              {ICONES[l.icone](22)}
              {l.court}
              {l.to === '/admin' && <BadgeDemandes nombre={demandes} className="absolute top-1.5 left-1/2 ml-1" />}
            </NavLink>
          ))}
      </nav>
    </div>
  )
}
