import type { FormEvent } from 'react'
import { Alerte, Button, Card, CardTitle, EmptyState, Input, QueryState, Select, Skeleton } from '@/components/ui'
import { Pastille } from '@/features/salle/Pastille'
import { useBasculerInvitation, useInvitations, useInviter } from '@/hooks/useAdmin'
import { heureZ, signature } from '@/lib/temps'
import { etatInvitation, ROLES, ROLES_INVITATION, type Invitation } from '@/services/admin.service'
import type { Role } from '@/services/session.service'

const ETATS = {
  attente: ['Pas encore utilisée', 'noir'],
  utilisee: ['Utilisée', 'vert'],
  expiree: ['Expirée', 'neutre'],
  annulee: ['Annulée', 'neutre'],
} as const

const dateZ = (d: string) => `${new Date(d).toISOString().slice(0, 10)} ${heureZ(d)}`

function LigneInvitation({ i }: { i: Invitation }) {
  const basculer = useBasculerInvitation()
  const etat = etatInvitation(i)
  const [mot, ton] = ETATS[etat]
  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-mono font-semibold break-all">{i.matricule}</h3>
          <p className="mt-0.5 text-xs text-text-muted">
            {ROLES.find(([r]) => r === i.role)?.[1]} · invité le {dateZ(i.cree_le)}
            {i.auteur && ` par ${signature(i.auteur)}`}
          </p>
          <p className="text-xs text-text-muted">
            {i.utilisee_le
              ? `Utilisée le ${dateZ(i.utilisee_le)}`
              : i.annulee_le
                ? `Annulée le ${dateZ(i.annulee_le)}`
                : `${etat === 'expiree' ? 'Expirée' : 'Expire'} le ${dateZ(i.expire_le)}`}
          </p>
        </div>
        <Pastille ton={ton}>{mot}</Pastille>
      </div>
      {basculer.isError && <Alerte>{basculer.error.message}</Alerte>}
      {etat !== 'utilisee' && (
        <Button
          variant="secondary"
          className="w-full"
          loading={basculer.isPending}
          onClick={() => basculer.mutate({ matricule: i.matricule, annuler: etat === 'attente' })}
          aria-label={`${etat === 'attente' ? 'Annuler' : 'Renouveler'} l'invitation ${i.matricule}`}
        >
          {etat === 'attente' ? "Annuler l'invitation" : 'Renouveler pour 7 jours'}
        </Button>
      )}
    </Card>
  )
}

export function Invitations() {
  const invitations = useInvitations()
  const inviter = useInviter()

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    inviter.mutate(
      { matricule: String(f.get('matricule') ?? ''), role: f.get('role') as Role },
      { onSuccess: () => form.reset() },
    )
  }

  return (
    <section aria-label="Invitations" className="space-y-4">
      <Card>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <CardTitle>Inviter une personne</CardTitle>
            <p className="mt-1 text-sm text-text-muted">
              Son compte sera actif dès son inscription, avec les qualifications qu'elle déclare. Quiconque connaît ce
              matricule peut s'en servir : n'invitez qu'une personne identifiée, qui s'inscrit tout de suite.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Matricule"
              name="matricule"
              required
              minLength={2}
              maxLength={30}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
            />
            <Select label="Rôle" name="role" defaultValue="operateur">
              {ROLES_INVITATION.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </div>
          {inviter.isError && <Alerte>{inviter.error.message}</Alerte>}
          {inviter.isSuccess && (
            <p role="status" className="rounded-control bg-success-soft px-4 py-3 text-sm font-semibold text-success">
              Invitation créée, valable 7 jours. La personne passe par « Demander un accès ».
            </p>
          )}
          <Button type="submit" className="w-full sm:w-auto" loading={inviter.isPending}>
            Créer l'invitation
          </Button>
        </form>
      </Card>

      <QueryState
        query={invitations}
        skeleton={
          <div className="grid gap-3 md:grid-cols-2">
            <Skeleton className="h-40 rounded-card bg-surface" />
            <Skeleton className="h-40 rounded-card bg-surface" />
          </div>
        }
        isEmpty={(l) => l.length === 0}
        empty={<EmptyState title="Aucune invitation" />}
      >
        {(liste) => (
          <div className="grid items-start gap-3 md:grid-cols-2">
            {liste.map((i) => (
              <LigneInvitation key={i.matricule} i={i} />
            ))}
          </div>
        )}
      </QueryState>
    </section>
  )
}
