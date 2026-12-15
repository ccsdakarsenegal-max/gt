import { useState, type FormEvent } from 'react'
import { Alerte, Button, Card, CardTitle, Input } from '@/components/ui'
import { BoutonAfficher } from '@/features/auth/BoutonAfficher'
import { useChangerMotDePasse } from '@/hooks/useAuth'
import { MDP_MIN, validerChangement, type ChangementMdp } from '@/services/auth.service'

/** Le titulaire du compte change lui-même son mot de passe : personne d'autre ne le voit. */
export function ChangerMotDePasse() {
  const changer = useChangerMotDePasse()
  const [ouvert, setOuvert] = useState(false)
  const [voir, setVoir] = useState(false)
  const [erreurs, setErreurs] = useState<ReturnType<typeof validerChangement>>({})

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    const c: ChangementMdp = {
      actuel: String(f.get('actuel') ?? ''),
      nouveau: String(f.get('nouveau') ?? ''),
      confirmation: String(f.get('confirmation') ?? ''),
    }
    const err = validerChangement(c)
    setErreurs(err)
    if (Object.keys(err).length) return
    changer.mutate(c, {
      onSuccess: () => {
        form.reset()
        setOuvert(false)
      },
    })
  }

  const type = voir ? 'text' : 'password'
  const afficher = <BoutonAfficher visible={voir} onToggle={() => setVoir((v) => !v)} />

  if (!ouvert)
    return (
      <div className="space-y-2">
        {changer.isSuccess && (
          <p role="status" className="rounded-control bg-success-soft px-4 py-3 text-sm font-semibold text-success">
            Mot de passe changé. Vos autres appareils sont déconnectés.
          </p>
        )}
        <Button variant="secondary" className="w-full sm:w-auto" onClick={() => setOuvert(true)}>
          Changer mon mot de passe
        </Button>
      </div>
    )

  return (
    <Card>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div>
          <CardTitle>Changer mon mot de passe</CardTitle>
          <p className="mt-1 text-sm text-text-muted">
            {MDP_MIN} caractères minimum. Vos autres appareils seront déconnectés.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <Input
            name="actuel"
            label="Mot de passe actuel"
            type={type}
            autoComplete="current-password"
            error={erreurs.actuel}
            action={afficher}
            autoFocus
          />
          <Input
            name="nouveau"
            label="Nouveau mot de passe"
            type={type}
            autoComplete="new-password"
            minLength={MDP_MIN}
            error={erreurs.nouveau}
          />
          <Input
            name="confirmation"
            label="Confirmer le nouveau"
            type={type}
            autoComplete="new-password"
            error={erreurs.confirmation}
          />
        </div>
        {changer.isError && <Alerte>{changer.error.message}</Alerte>}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <Button type="button" variant="secondary" onClick={() => setOuvert(false)}>
            Annuler
          </Button>
          <Button type="submit" loading={changer.isPending}>
            Enregistrer
          </Button>
        </div>
      </form>
    </Card>
  )
}
