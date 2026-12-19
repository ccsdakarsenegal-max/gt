import { useState, type FormEvent } from 'react'
import { Alerte, Button, Card, Input, Select } from '@/components/ui'
import { Pastille } from '@/features/salle/Pastille'
import { useModifierCompte } from '@/hooks/useAdmin'
import { cn } from '@/lib/cn'
import { ROLES, type ChampsCompte, type Compte } from '@/services/admin.service'
import { GRADES, POSTES, type CodePoste, type StatutCompte } from '@/services/auth.service'
import type { Role } from '@/services/session.service'

const STATUTS = {
  en_attente: ['En attente', 'rouge'],
  actif: ['Actif', 'vert'],
  desactive: ['Désactivé', 'neutre'],
} as const

/** Fiche d'un compte : résumé, puis formulaire complet (ouvert d'office pour une demande à traiter). */
export function CarteCompte({ c, soi }: { c: Compte; soi: boolean }) {
  const [ouvert, setOuvert] = useState(c.statut === 'en_attente')
  const [mot, ton] = STATUTS[c.statut]
  const confirmees = c.qualifications.filter((q) => q.confirmee).map((q) => q.poste)

  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold break-words">
            {c.grade} {c.nom_complet} {soi && <span className="text-text-muted">(vous)</span>}
          </h3>
          <p className="mt-0.5 text-xs break-words text-text-muted">
            Matricule <span className="font-mono">{c.matricule}</span> · {c.unite} · demandé le {c.cree_le.slice(0, 10)}
          </p>
        </div>
        <Pastille ton={ton}>{mot}</Pastille>
      </div>

      {ouvert ? (
        <EditeurCompte c={c} soi={soi} onFermer={c.statut === 'en_attente' ? undefined : () => setOuvert(false)} />
      ) : (
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-sm">
            <span className="font-semibold">{ROLES.find(([r]) => r === c.role)?.[1]}</span>
            <span className="font-mono text-xs text-text-muted">
              {' · '}
              {confirmees.length ? confirmees.join(' ') : 'aucune qualification'}
            </span>
          </p>
          <Button
            variant="secondary"
            onClick={() => setOuvert(true)}
            aria-label={`Modifier ${c.grade} ${c.nom_complet}`}
          >
            Modifier
          </Button>
        </div>
      )}
    </Card>
  )
}

function EditeurCompte({ c, soi, onFermer }: { c: Compte; soi: boolean; onFermer?: () => void }) {
  const modifier = useModifierCompte()
  const [quals, setQuals] = useState<CodePoste[]>(c.qualifications.filter((q) => q.confirmee).map((q) => q.poste))
  const basculer = (p: CodePoste) => setQuals((q) => (q.includes(p) ? q.filter((x) => x !== p) : [...q, p]))

  /** N'envoie que ce qui change ; un compte en attente ou désactivé est activé du même coup. */
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const champs: ChampsCompte = {}
    for (const k of ['grade', 'nom_complet', 'unite'] as const) {
      const v = String(f.get(k) ?? '').trim()
      if (v !== c[k]) champs[k] = v
    }
    const role = f.get('role') as Role | null // absent si désactivé (son propre compte)
    if (role && role !== c.role) champs.role = role
    if (c.statut !== 'actif') champs.statut = 'actif'
    modifier.mutate({ compte: c, quals, champs }, { onSuccess: onFermer })
  }
  const changerStatut = (statut: StatutCompte) => modifier.mutate({ compte: c, champs: { statut } })

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Select label="Grade" name="grade" defaultValue={c.grade}>
          {!GRADES.some(([abr]) => abr === c.grade) && <option value={c.grade}>{c.grade}</option>}
          {GRADES.map(([abr, nom]) => (
            <option key={abr} value={abr}>
              {nom}
            </option>
          ))}
        </Select>
        <Select label="Rôle" name="role" defaultValue={c.role} disabled={soi}>
          {ROLES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
      </div>
      <Input
        label="Nom complet"
        name="nom_complet"
        defaultValue={c.nom_complet}
        required
        pattern=".*\S.*"
        maxLength={120}
      />
      <Input label="Unité" name="unite" defaultValue={c.unite} required pattern=".*\S.*" maxLength={120} />

      <fieldset>
        <legend className="mb-2 text-[13px] font-semibold">Qualifications (cocher = confirmée)</legend>
        <div className="grid grid-cols-3 gap-2">
          {POSTES.map((p) => {
            const declaree = c.qualifications.some((q) => q.poste === p)
            return (
              <label
                key={p}
                className={cn(
                  'flex min-h-12 items-center gap-2 rounded-control px-3 py-1.5 font-mono text-sm font-bold',
                  quals.includes(p) ? 'bg-success-soft text-success' : 'bg-muted',
                )}
              >
                <input
                  type="checkbox"
                  className="size-5 accent-success"
                  checked={quals.includes(p)}
                  onChange={() => basculer(p)}
                />
                <span>
                  {p}
                  {declaree && <span className="block font-sans text-[11px] font-medium">déclarée</span>}
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      {modifier.isError && <Alerte>{modifier.error.message}</Alerte>}

      {c.statut === 'en_attente' ? (
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="danger"
            loading={modifier.isPending}
            onClick={() => changerStatut('desactive')}
          >
            Refuser
          </Button>
          <Button type="submit" loading={modifier.isPending}>
            Activer
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="secondary" onClick={onFermer}>
            Annuler
          </Button>
          <Button type="submit" loading={modifier.isPending}>
            {c.statut === 'actif' ? 'Enregistrer' : 'Réactiver'}
          </Button>
          {c.statut === 'actif' && !soi && (
            <>
              <Button
                type="button"
                variant="danger"
                className="col-span-2"
                loading={modifier.isPending}
                onClick={() => changerStatut('desactive')}
              >
                Désactiver le compte
              </Button>
              <p className="col-span-2 text-xs text-text-muted">
                Désactiver un compte libère aussi le poste qu'il tient.
              </p>
            </>
          )}
        </div>
      )}
    </form>
  )
}
