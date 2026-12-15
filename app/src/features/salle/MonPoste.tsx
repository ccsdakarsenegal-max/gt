import { useState, type FormEvent } from 'react'
import { Alerte, Button, Card, CardTitle, Input } from '@/components/ui'
import { useArmer, useCocher, useDefaut, usePrendrePoste, useQuitterPoste } from '@/hooks/useSalle'
import { cn } from '@/lib/cn'
import { heureZ } from '@/lib/temps'
import { etatPoste, type Poste } from '@/services/postes.service'
import type { Moi } from '@/services/session.service'
import { Pastille } from './Pastille'

/** Prise de service → check-list → armement → défaut / fin de poste. */
export function MonPoste({ moi, postes }: { moi: Moi; postes: Poste[] }) {
  const mien = postes.find((p) => p.prise?.profil_id === moi.id)
  return mien ? <PosteTenu poste={mien} /> : <PrendrePoste moi={moi} postes={postes} />
}

function PrendrePoste({ moi, postes }: { moi: Moi; postes: Poste[] }) {
  const prendre = usePrendrePoste()
  const possibles = postes.filter((p) => moi.qualifications.includes(p.code as never))
  return (
    <Card className="space-y-4">
      <div>
        <CardTitle>Prise de service</CardTitle>
        <p className="mt-1 text-sm text-text-muted">Choisissez votre poste. Un poste = une seule personne.</p>
      </div>
      {possibles.length === 0 ? (
        <p className="text-sm text-text-muted">
          Aucune qualification confirmée : l'administrateur doit confirmer vos qualifications.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {possibles.map((p) => {
            const pris = !!p.prise
            return (
              <button
                key={p.code}
                type="button"
                disabled={pris || prendre.isPending}
                onClick={() => prendre.mutate(p.code)}
                className={cn(
                  'flex min-h-16 flex-col items-start justify-center rounded-control px-3.5 py-2.5 text-left transition',
                  pris
                    ? 'cursor-not-allowed bg-muted text-text-muted'
                    : 'souleve bg-brand text-brand-foreground hover:bg-brand-hover',
                )}
              >
                <span className="font-mono text-base font-bold">{p.code}</span>
                <span className="text-xs opacity-80">{pris ? `Pris par ${titulaire(p)}` : p.libelle}</span>
              </button>
            )
          })}
        </div>
      )}
      {prendre.isError && <Alerte>{prendre.error.message}</Alerte>}
    </Card>
  )
}

const titulaire = (p: Poste) =>
  p.prise?.titulaire ? `${p.prise.titulaire.grade} ${p.prise.titulaire.nom_complet}` : 'un autre opérateur'

function PosteTenu({ poste }: { poste: Poste }) {
  const prise = poste.prise!
  const etat = etatPoste(poste)
  const cocher = useCocher()
  const armer = useArmer()
  const defaut = useDefaut()
  const quitter = useQuitterPoste()
  const [motifOuvert, setMotifOuvert] = useState(false)
  const toutCoche = poste.controles.every((c) => prise.coches.includes(c.id))
  const erreur = cocher.error ?? armer.error ?? defaut.error ?? quitter.error

  function onDefaut(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const motif = String(new FormData(e.currentTarget).get('motif') ?? '')
    defaut.mutate({ priseId: prise.id, motif }, { onSuccess: () => setMotifOuvert(false) })
  }

  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-semibold text-text-muted">Mon poste · depuis {heureZ(prise.debut)}</p>
          <CardTitle className="mt-1 text-xl">
            <span className="font-mono">{poste.code}</span> · {poste.libelle}
          </CardTitle>
        </div>
        {etat === 'arme' && <Pastille ton="vert">Armé {heureZ(prise.arme_le!)}</Pastille>}
        {etat === 'armement' && <Pastille>Check-list</Pastille>}
        {etat === 'defaut' && <Pastille ton="rouge">Défaut</Pastille>}
      </div>

      {etat === 'defaut' && (
        <Alerte>
          Défaut signalé à {heureZ(prise.defaut_le!)} : {prise.defaut_motif}
        </Alerte>
      )}

      {etat === 'armement' && (
        <fieldset className="space-y-1">
          <legend className="mb-2 text-sm font-semibold">Check-list (MANEX ch. 3 § 1.1–1.2)</legend>
          {poste.controles.map((c) => {
            const fait = prise.coches.includes(c.id)
            return (
              <label
                key={c.id}
                className={cn(
                  'flex min-h-12 cursor-pointer items-center gap-3 rounded-control px-3 py-2.5 text-sm',
                  fait ? 'bg-success-soft' : 'bg-muted hover:bg-border-strong',
                )}
              >
                <input
                  type="checkbox"
                  className="size-5 accent-success"
                  checked={fait}
                  disabled={fait || cocher.isPending}
                  onChange={() => cocher.mutate({ priseId: prise.id, controleId: c.id })}
                />
                <span className="flex-1">{c.libelle}</span>
              </label>
            )
          })}
        </fieldset>
      )}

      {erreur && <Alerte>{erreur.message}</Alerte>}

      {motifOuvert ? (
        <form onSubmit={onDefaut} className="space-y-3">
          <Input name="motif" label="Motif du défaut (obligatoire)" required minLength={3} autoFocus />
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" onClick={() => setMotifOuvert(false)}>
              Annuler
            </Button>
            <Button type="submit" variant="danger" loading={defaut.isPending}>
              Signaler
            </Button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {etat !== 'arme' && (
            <Button
              disabled={!toutCoche}
              loading={armer.isPending}
              onClick={() => armer.mutate(prise.id)}
              className="col-span-2"
            >
              {etat === 'defaut' ? 'Réarmer le poste' : toutCoche ? 'Armer le poste' : 'Cochez toute la check-list'}
            </Button>
          )}
          {etat !== 'defaut' && (
            <Button variant="secondary" onClick={() => setMotifOuvert(true)}>
              Signaler un défaut
            </Button>
          )}
          <Button
            variant="ghost"
            loading={quitter.isPending}
            onClick={() => quitter.mutate(prise.id)}
            className={etat === 'defaut' ? 'col-span-2' : undefined}
          >
            Quitter le poste
          </Button>
        </div>
      )}
    </Card>
  )
}
