import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Alerte, Button, Input } from '@/components/ui'
import { useConnexion } from '@/hooks/useAuth'
import { BoutonAfficher } from '@/features/auth/BoutonAfficher'
import { Marque } from '@/features/auth/Marque'

export function ConnexionPage() {
  const navigate = useNavigate()
  const connexion = useConnexion()
  const [voirMdp, setVoirMdp] = useState(false)

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    connexion.mutate(
      { matricule: String(f.get('matricule') ?? ''), motDePasse: String(f.get('motDePasse') ?? '') },
      { onSuccess: () => navigate('/', { replace: true }) },
    )
  }

  return (
    <div className="min-h-full bg-surface">
      <main className="mx-auto flex min-h-dvh max-w-[440px] flex-col gap-9 px-6 pt-[max(72px,env(safe-area-inset-top))] pb-[max(40px,env(safe-area-inset-bottom))] md:justify-center md:pt-10">
        <Marque />
        <div>
          <h1 className="text-[30px] font-[650] tracking-[-0.02em]">Connexion</h1>
          <p className="mt-2 text-[15px] text-text-muted">Accès réservé au personnel de la salle C2.</p>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-[18px]">
          <Input
            label="Matricule"
            name="matricule"
            autoComplete="username"
            spellCheck={false}
            autoCapitalize="none"
            required
          />
          <Input
            label="Mot de passe"
            name="motDePasse"
            type={voirMdp ? 'text' : 'password'}
            autoComplete="current-password"
            required
            action={<BoutonAfficher visible={voirMdp} onToggle={() => setVoirMdp((v) => !v)} />}
          />
          {connexion.error && <Alerte>{connexion.error.message}</Alerte>}
          <Button type="submit" loading={connexion.isPending} className="mt-1.5 h-13 text-base font-[650]">
            Se connecter
          </Button>
        </form>

        <div className="mt-auto flex flex-col items-center gap-3.5 md:mt-6">
          <Link
            to="/demande-acces"
            className="flex h-13 w-full items-center justify-center rounded-control bg-muted text-[15px] font-semibold hover:bg-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Demander un accès
          </Link>
          <p className="text-center text-[13px] text-text-muted">
            Mot de passe oublié : contactez l'administrateur de la salle.
          </p>
        </div>
      </main>
    </div>
  )
}
