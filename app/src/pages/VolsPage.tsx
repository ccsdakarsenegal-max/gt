import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Alerte, Button, Card, EmptyState, Input, QueryState, Select, Skeleton } from '@/components/ui'
import { CarteVol } from '@/features/vols/CarteVol'
import { useMaintenant } from '@/hooks/useMaintenant'
import { useCreerVol, useVols } from '@/hooks/useSalle'
import { cn } from '@/lib/cn'
import {
  compterEtats,
  ESCADRONS,
  ETATS,
  etatVol,
  jourUtc,
  TAGS,
  validerVol,
  type EtatVol,
  type NouveauVol,
} from '@/services/vols.service'

const GRILLE = 'grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3'
const FILTRES = [undefined, ...(Object.keys(ETATS) as EtatVol[])]

function FormulaireVol({ onFini }: { onFini: () => void }) {
  const creer = useCreerVol()
  const [erreurs, setErreurs] = useState<ReturnType<typeof validerVol>>({})

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const v = (k: string) => String(f.get(k) ?? '').trim()
    const vol: NouveauVol = {
      jour: v('jour'),
      escadron: v('escadron'),
      tag: v('tag'),
      indicatif: v('indicatif').toUpperCase(),
      immatriculation: v('immatriculation').toUpperCase(),
      aeronef: v('aeronef'),
      mission: v('mission'),
      depart: v('depart').toUpperCase(),
      arrivee: v('arrivee').toUpperCase(),
      h_dep: v('h_dep'),
      h_att: v('h_att'),
    }
    const err = validerVol(vol)
    setErreurs(err)
    if (Object.keys(err).length) return
    creer.mutate(vol, { onSuccess: onFini })
  }

  return (
    <Card>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <h2 className="text-base font-semibold">Nouveau vol</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Input name="indicatif" label="Indicatif" autoCapitalize="characters" error={erreurs.indicatif} />
          <Input
            name="immatriculation"
            label="Immatriculation"
            autoCapitalize="characters"
            error={erreurs.immatriculation}
          />
          <div className="col-span-2">
            <Input
              name="jour"
              type="date"
              label="Date du vol (UTC)"
              defaultValue={jourUtc()}
              min={jourUtc()}
              error={erreurs.jour}
            />
          </div>
          <Input name="h_dep" label="H/DEP (Z)" inputMode="numeric" placeholder="1350" error={erreurs.h_dep} />
          <Input name="h_att" label="H/ATT (Z)" inputMode="numeric" placeholder="1520" error={erreurs.h_att} />
          <Input
            name="depart"
            label="Départ"
            maxLength={4}
            placeholder="GOOY"
            autoCapitalize="characters"
            error={erreurs.depart}
          />
          <Input
            name="arrivee"
            label="Arrivée"
            maxLength={4}
            placeholder="GOOY"
            autoCapitalize="characters"
            error={erreurs.arrivee}
          />
          <Select name="escadron" label="Escadron" defaultValue="TRANSPORT">
            {ESCADRONS.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </Select>
          <Select name="tag" label="Type" defaultValue="">
            {TAGS.map((t) => (
              <option key={t} value={t}>
                {t || 'Standard'}
              </option>
            ))}
          </Select>
          <Input name="aeronef" label="Aéronef" />
          <Input name="mission" label="Mission" />
        </div>
        {creer.isError && <Alerte>{creer.error.message}</Alerte>}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <Button type="button" variant="secondary" onClick={onFini}>
            Annuler
          </Button>
          <Button type="submit" loading={creer.isPending}>
            Enregistrer
          </Button>
        </div>
      </form>
    </Card>
  )
}

export function VolsPage() {
  const vols = useVols()
  const maintenant = useMaintenant()
  const [ajout, setAjout] = useState(false)
  // Le filtre est dans l'adresse : le tableau de bord ouvre /vols?etat=en-l-air.
  const [params, setParams] = useSearchParams()
  const filtre = FILTRES.find((e) => e && e === params.get('etat'))
  const nombres = vols.data && compterEtats(vols.data, maintenant)

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-[650] tracking-[-0.02em]">Suivi des vols</h1>
          <p className="mt-1 text-sm text-text-muted">
            Vols du jour et tous ceux qui ne sont pas terminés, même d'un autre jour. Heures UTC (Z).
          </p>
        </div>
        {!ajout && (
          <Button className="shrink-0" onClick={() => setAjout(true)}>
            Nouveau vol
          </Button>
        )}
      </div>
      {ajout && <FormulaireVol onFini={() => setAjout(false)} />}

      <div role="group" aria-label="Filtrer par état" className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {FILTRES.map((e) => (
          <button
            key={e ?? 'tous'}
            type="button"
            aria-pressed={filtre === e}
            onClick={() => setParams(e ? { etat: e } : {}, { replace: true })}
            className={cn(
              'flex h-11 items-center justify-between gap-2 rounded-control px-3.5 text-sm font-semibold',
              !e && 'col-span-2 xl:col-span-1',
              filtre === e
                ? 'bg-brand text-brand-foreground'
                : cn('bg-surface hover:bg-border-strong', e === 'retarde' && !!nombres?.retarde && 'text-danger-text'),
            )}
          >
            {e ? ETATS[e] : 'Tous'}
            <span className="font-mono">{nombres ? (e ? nombres[e] : vols.data!.length) : '–'}</span>
          </button>
        ))}
      </div>

      <QueryState
        query={vols}
        skeleton={
          <div className={GRILLE}>
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-80 rounded-card" />
            ))}
          </div>
        }
        isEmpty={(l) => l.length === 0}
        empty={<EmptyState title="Aucun vol à suivre" description="Saisissez le premier vol de la journée." />}
      >
        {(liste) => {
          const visibles = filtre ? liste.filter((v) => etatVol(v, maintenant) === filtre) : liste
          if (filtre && !visibles.length)
            return (
              <EmptyState title={`${ETATS[filtre]} : aucun vol`} description="Touchez « Tous » pour tout revoir." />
            )
          return (
            <div className={GRILLE}>
              {visibles.map((v) => (
                <CarteVol key={v.id} v={v} maintenant={maintenant} />
              ))}
            </div>
          )
        }}
      </QueryState>
    </div>
  )
}
