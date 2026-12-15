import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Alerte, Button, Input, MessageErreur, Select } from '@/components/ui'
import { BoutonAfficher } from '@/features/auth/BoutonAfficher'
import { useDemandeAcces } from '@/hooks/useAuth'
import { cn } from '@/lib/cn'
import { GRADES, MDP_MIN, POSTES, validerDemande, type CodePoste, type DemandeAcces } from '@/services/auth.service'

type Erreurs = ReturnType<typeof validerDemande>

export function DemandeAccesPage() {
  const navigate = useNavigate()
  const demande = useDemandeAcces()
  const [voirMdp, setVoirMdp] = useState(false)
  const [quals, setQuals] = useState<CodePoste[]>([])
  const [erreurs, setErreurs] = useState<Erreurs>({})

  function basculer(code: CodePoste) {
    setQuals((q) => (q.includes(code) ? q.filter((c) => c !== code) : [...q, code]))
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const d: DemandeAcces = {
      matricule: String(f.get('matricule') ?? ''),
      grade: String(f.get('grade') ?? ''),
      nomComplet: String(f.get('nomComplet') ?? ''),
      unite: String(f.get('unite') ?? ''),
      qualifications: quals,
      motDePasse: String(f.get('motDePasse') ?? ''),
    }
    const err = validerDemande(d)
    setErreurs(err)
    const premier = Object.keys(err)[0]
    if (premier) {
      e.currentTarget.querySelector<HTMLElement>(`[name="${premier}"]`)?.focus()
      return
    }
    demande.mutate(d, {
      onSuccess: () =>
        navigate('/demande-envoyee', {
          replace: true,
          state: { grade: d.grade, nom: d.nomComplet.trim(), matricule: d.matricule.trim() },
        }),
    })
  }

  return (
    <div className="min-h-full bg-surface">
      <main className="mx-auto flex max-w-[440px] flex-col gap-7 px-6 pt-[max(56px,env(safe-area-inset-top))] pb-[max(40px,env(safe-area-inset-bottom))] md:pt-16">
        <Link
          to="/connexion"
          className="inline-flex h-11 items-center gap-1.5 self-start text-[15px] font-medium focus-visible:outline-2 focus-visible:outline-brand"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
          Connexion
        </Link>
        <div>
          <h1 className="text-[28px] font-[650] tracking-[-0.02em]">Demander un accès</h1>
          <p className="mt-2 text-[15px] text-text-muted">
            L'administrateur vérifie votre demande avant d'activer le compte.
          </p>
        </div>

        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-[18px]">
          <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-3">
            <Input
              label="Matricule"
              name="matricule"
              autoComplete="username"
              spellCheck={false}
              autoCapitalize="none"
              error={erreurs.matricule}
            />
            <Select label="Grade" name="grade" autoComplete="honorific-prefix" defaultValue="" error={erreurs.grade}>
              <option value="" disabled>
                Choisir
              </option>
              {GRADES.map(([abr, nom]) => (
                <option key={abr} value={abr}>
                  {nom}
                </option>
              ))}
            </Select>
          </div>
          <Input label="Nom complet" name="nomComplet" autoComplete="name" error={erreurs.nomComplet} />
          <Input
            label="Unité"
            name="unite"
            autoComplete="organization"
            defaultValue="CDACO / CCS Dakar"
            error={erreurs.unite}
          />

          <fieldset aria-describedby="quals-aide" className="flex flex-col gap-2">
            <legend className="mb-2 text-[13px] font-semibold">Qualifications</legend>
            <div className="grid grid-cols-3 gap-2">
              {POSTES.map((code) => {
                const coche = quals.includes(code)
                return (
                  <label
                    key={code}
                    className={cn(
                      'flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] font-mono text-sm font-semibold transition',
                      'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand',
                      coche ? 'bg-brand text-brand-foreground' : 'bg-muted text-text-soft',
                    )}
                  >
                    <input
                      type="checkbox"
                      name="qualifications"
                      value={code}
                      checked={coche}
                      onChange={() => basculer(code)}
                      className="sr-only"
                    />
                    {coche && (
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden
                      >
                        <path d="M5 12l5 5 9-10" />
                      </svg>
                    )}
                    {code}
                  </label>
                )
              })}
            </div>
            {erreurs.qualifications ? (
              <MessageErreur id="quals-aide">{erreurs.qualifications}</MessageErreur>
            ) : (
              <span id="quals-aide" className="text-xs text-text-muted">
                Confirmées par l'administrateur à l'activation.
              </span>
            )}
          </fieldset>

          <Input
            label="Mot de passe"
            name="motDePasse"
            type={voirMdp ? 'text' : 'password'}
            autoComplete="new-password"
            minLength={MDP_MIN}
            hint={`${MDP_MIN} caractères minimum.`}
            error={erreurs.motDePasse}
            action={<BoutonAfficher visible={voirMdp} onToggle={() => setVoirMdp((v) => !v)} />}
          />

          {demande.error && <Alerte>{demande.error.message}</Alerte>}
          <Button type="submit" loading={demande.isPending} className="mt-1.5 h-13 text-base font-[650]">
            Envoyer la demande
          </Button>
        </form>
      </main>
    </div>
  )
}
