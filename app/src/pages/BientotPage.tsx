import { Link } from 'react-router-dom'

/** Écran pas encore construit : on avance un écran à la fois, validé par Sam. */
export function BientotPage({ titre }: { titre: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[440px] flex-col justify-center gap-4 px-6">
      <h1 className="text-2xl font-[650]">{titre}</h1>
      <p className="text-text-muted">Cet écran arrive à la prochaine étape.</p>
      <Link to="/connexion" className="font-semibold underline">
        Retour à la connexion
      </Link>
    </main>
  )
}
