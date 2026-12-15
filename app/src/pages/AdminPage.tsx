import { useState } from 'react'
import { Navigate, useOutletContext } from 'react-router-dom'
import { Alerte, Button, Card, EmptyState, QueryState, Skeleton } from '@/components/ui'
import { useComptes, useValiderCompte } from '@/hooks/useSalle'
import { cn } from '@/lib/cn'
import { Pastille } from '@/features/salle/Pastille'
import { ROLES, type Compte } from '@/services/admin.service'
import type { CodePoste } from '@/services/auth.service'
import type { Moi, Role } from '@/services/session.service'

const STATUTS = {
  en_attente: ['En attente', 'noir'],
  actif: ['Actif', 'vert'],
  desactive: ['Désactivé', 'rouge'],
} as const

function CarteCompte({ c, moi }: { c: Compte; moi: Moi }) {
  const valider = useValiderCompte()
  const [quals, setQuals] = useState<CodePoste[]>(c.qualifications.filter((q) => q.confirmee).map((q) => q.poste))
  const [role, setRole] = useState<Role>(c.role)
  const soi = c.id === moi.id
  const [mot, ton] = STATUTS[c.statut]
  const basculer = (p: CodePoste) => setQuals((q) => (q.includes(p) ? q.filter((x) => x !== p) : [...q, p]))
  const envoyer = (champs: Parameters<typeof valider.mutate>[0]['champs']) =>
    valider.mutate({ compte: c, quals, champs })

  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">
            {c.grade} {c.nom_complet} {soi && <span className="text-text-muted">(vous)</span>}
          </p>
          <p className="text-xs text-text-muted">
            Matricule <span className="font-mono">{c.matricule}</span> · {c.unite} · demandé le{' '}
            {new Date(c.cree_le).toISOString().slice(0, 10)}
          </p>
        </div>
        <Pastille ton={ton}>{mot}</Pastille>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold text-text-muted">
          Qualifications déclarées (cocher = confirmée)
        </legend>
        <div className="flex flex-wrap gap-1.5">
          {c.qualifications.map((q) => (
            <label
              key={q.poste}
              className={cn(
                'flex h-11 cursor-pointer items-center gap-2 rounded-control px-3 font-mono text-sm font-bold',
                quals.includes(q.poste) ? 'bg-success-soft text-success' : 'bg-muted',
              )}
            >
              <input
                type="checkbox"
                className="size-4 accent-success"
                checked={quals.includes(q.poste)}
                onChange={() => basculer(q.poste)}
              />
              {q.poste}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block space-y-1 text-xs font-semibold text-text-muted">
        Rôle
        <select
          value={role}
          disabled={soi}
          onChange={(e) => setRole(e.target.value as Role)}
          className="h-11 w-full rounded-control bg-muted px-2.5 text-sm font-semibold text-text outline-none focus:bg-surface focus:shadow-[inset_0_0_0_2px_var(--color-brand)]"
        >
          {ROLES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>

      {valider.isError && <Alerte>{valider.error.message}</Alerte>}

      <div className="grid grid-cols-2 gap-2">
        {c.statut === 'en_attente' && (
          <>
            <Button variant="danger" loading={valider.isPending} onClick={() => envoyer({ statut: 'desactive' })}>
              Refuser
            </Button>
            <Button loading={valider.isPending} onClick={() => envoyer({ statut: 'actif', role })}>
              Activer
            </Button>
          </>
        )}
        {c.statut === 'actif' && (
          <>
            <Button
              variant="secondary"
              disabled={soi}
              loading={valider.isPending}
              onClick={() => envoyer({ statut: 'desactive' })}
            >
              Désactiver
            </Button>
            <Button loading={valider.isPending} onClick={() => envoyer(soi ? {} : { role })}>
              Enregistrer
            </Button>
          </>
        )}
        {c.statut === 'desactive' && (
          <Button
            className="col-span-2"
            variant="secondary"
            loading={valider.isPending}
            onClick={() => envoyer({ statut: 'actif', role })}
          >
            Réactiver
          </Button>
        )}
      </div>
    </Card>
  )
}

export function AdminPage() {
  const moi = useOutletContext<Moi>()
  const comptes = useComptes()
  if (moi.role !== 'admin') return <Navigate to="/" replace />
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-[650] tracking-[-0.02em]">Comptes</h1>
        <p className="mt-1 text-sm text-text-muted">
          Vérifiez l'identité avant d'activer. Seules les qualifications confirmées permettent d'armer un poste.
        </p>
      </div>
      <QueryState
        query={comptes}
        skeleton={
          <div className="grid gap-3 md:grid-cols-2">
            <Skeleton className="h-64 rounded-card" />
            <Skeleton className="h-64 rounded-card" />
          </div>
        }
        isEmpty={(l) => l.length === 0}
        empty={<EmptyState title="Aucun compte" />}
      >
        {(liste) => (
          <>
            {(['en_attente', 'actif', 'desactive'] as const).map((s) => {
              const groupe = liste.filter((c) => c.statut === s)
              if (!groupe.length) return null
              return (
                <section key={s} className="space-y-3">
                  <h2 className="text-base font-semibold">
                    {STATUTS[s][0]} ({groupe.length})
                  </h2>
                  <div className="grid items-start gap-3 md:grid-cols-2">
                    {groupe.map((c) => (
                      <CarteCompte key={c.id} c={c} moi={moi} />
                    ))}
                  </div>
                </section>
              )
            })}
          </>
        )}
      </QueryState>
    </div>
  )
}
