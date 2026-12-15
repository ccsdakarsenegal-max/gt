import { Link, useLocation } from 'react-router-dom'
import { Marque } from '@/features/auth/Marque'

type Etat = { grade?: string; nom?: string; matricule?: string } | null

export function DemandeEnvoyeePage() {
  const d = useLocation().state as Etat
  return (
    <div className="min-h-full bg-surface">
      <main className="mx-auto flex min-h-dvh max-w-[440px] flex-col gap-9 px-6 pt-[max(72px,env(safe-area-inset-top))] pb-10 md:justify-center md:pt-10">
        <Marque />
        <div>
          <h1 className="text-[30px] font-[650] tracking-[-0.02em]">Demande envoyée</h1>
          <p className="mt-2 text-[15px] text-text-muted">
            {d?.nom ? `${d.grade} ${d.nom}, votre` : 'Votre'} demande d'accès
            {d?.matricule ? ` (matricule ${d.matricule})` : ''} attend la validation de l'administrateur.
          </p>
        </div>
        <ol className="space-y-3 text-[15px]">
          <li className="flex items-center gap-3">
            <span className="grid size-7 place-items-center rounded-full bg-success text-xs font-bold text-white">
              ✓
            </span>
            Demande reçue
          </li>
          <li className="flex items-center gap-3">
            <span className="grid size-7 place-items-center rounded-full bg-muted text-xs font-bold">2</span>
            Vérification de votre identité et de vos qualifications
          </li>
          <li className="flex items-center gap-3">
            <span className="grid size-7 place-items-center rounded-full bg-muted text-xs font-bold">3</span>
            Activation du compte : vous pourrez vous connecter
          </li>
        </ol>
        <Link
          to="/connexion"
          className="inline-flex h-12 items-center justify-center rounded-control bg-brand font-semibold text-brand-foreground"
        >
          Retour à la connexion
        </Link>
      </main>
    </div>
  )
}
