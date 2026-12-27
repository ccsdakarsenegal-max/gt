import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Alerte, Button, Card, EmptyState, Input, QueryState, Select, Skeleton } from '@/components/ui'
import { ChoixPeriode } from '@/features/rapport/ChoixPeriode'
import { CarteVol } from '@/features/vols/CarteVol'
import { LigneVol } from '@/features/vols/LigneVol'
import { useMaintenant } from '@/hooks/useMaintenant'
import { usePeriode } from '@/hooks/usePeriode'
import { useCreerVol, useEscadrons, useVols, useVolsPeriode } from '@/hooks/useSalle'
import { cn } from '@/lib/cn'
import { libellePeriode, type Bornes } from '@/lib/periode'
import { heuresDeVol } from '@/lib/temps'
import { escadronsProposes } from '@/services/escadrons.service'
import {
  compterEtats,
  ETATS,
  etatVol,
  jourUtc,
  parJour,
  TAGS,
  tempsTotal,
  validerVol,
  type EtatVol,
  type NouveauVol,
  type Vol,
} from '@/services/vols.service'

const GRILLE = 'grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3'
const FILTRES = [undefined, ...(Object.keys(ETATS) as EtatVol[])]

const lireFiltre = (p: URLSearchParams) => FILTRES.find((e) => e && e === p.get('etat'))
const dateLongue = (jour: string) =>
  new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
    Date.parse(jour),
  )

function FormulaireVol({ onFini }: { onFini: () => void }) {
  const creer = useCreerVol()
  const escadrons = escadronsProposes(useEscadrons().data)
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
          <Select name="escadron" label="Escadron">
            {escadrons.map((e) => (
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

function Filtres({ vols, maintenant }: { vols: Vol[] | undefined; maintenant: Date }) {
  const [params, setParams] = useSearchParams()
  const filtre = lireFiltre(params)
  const nombres = vols && compterEtats(vols, maintenant)
  const choisir = (e?: EtatVol) =>
    setParams(
      (p) => {
        if (e) p.set('etat', e)
        else p.delete('etat')
        return p
      },
      { replace: true },
    )
  return (
    <div role="group" aria-label="Filtrer par état" className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
      {FILTRES.map((e) => (
        <button
          key={e ?? 'tous'}
          type="button"
          aria-pressed={filtre === e}
          onClick={() => choisir(e)}
          className={cn(
            'flex h-11 items-center justify-between gap-2 rounded-control px-3.5 text-sm font-semibold',
            !e && 'col-span-2 xl:col-span-1',
            filtre === e
              ? 'bg-brand text-brand-foreground'
              : cn('bg-surface hover:bg-border-strong', e === 'retarde' && !!nombres?.retarde && 'text-danger-text'),
          )}
        >
          {e ? ETATS[e] : 'Tous'}
          <span className="font-mono">{nombres ? (e ? nombres[e] : vols.length) : '–'}</span>
        </button>
      ))}
    </div>
  )
}

const FiltreVide = ({ filtre }: { filtre: EtatVol }) => (
  <EmptyState title={`${ETATS[filtre]} : aucun vol`} description="Touchez « Tous » pour tout revoir." />
)

function VolsEnCours({ maintenant }: { maintenant: Date }) {
  const vols = useVols()
  const filtre = lireFiltre(useSearchParams()[0])
  return (
    <>
      <Filtres vols={vols.data} maintenant={maintenant} />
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
          if (filtre && !visibles.length) return <FiltreVide filtre={filtre} />
          return (
            <div className={GRILLE}>
              {visibles.map((v) => (
                <CarteVol key={v.id} v={v} maintenant={maintenant} />
              ))}
            </div>
          )
        }}
      </QueryState>
    </>
  )
}

function VolsPasses({ dates, maintenant }: { dates: Bornes; maintenant: Date }) {
  const vols = useVolsPeriode(dates)
  const filtre = lireFiltre(useSearchParams()[0])
  return (
    <>
      <Filtres vols={vols.data} maintenant={maintenant} />
      <QueryState
        query={vols}
        skeleton={
          <div className="space-y-2">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-16 rounded-card bg-surface" />
            ))}
          </div>
        }
        isEmpty={(l) => l.length === 0}
        empty={<EmptyState title="Aucun vol sur cette période" description="Changez de dates ou d’onglet." />}
      >
        {(liste) => {
          const visibles = filtre ? liste.filter((v) => etatVol(v, maintenant) === filtre) : liste
          if (filtre && !visibles.length) return <FiltreVide filtre={filtre} />
          const temps = tempsTotal(visibles)
          return (
            <div className="space-y-5">
              <p className="text-sm">
                Temps de vol total <strong className="font-mono">{heuresDeVol(temps.minutes)}</strong>
                {temps.sansHeures > 0 && (
                  <span className="text-text-muted">
                    {' '}
                    · {temps.sansHeures} vol(s) sans heures réelles, non compté(s)
                  </span>
                )}
              </p>
              {parJour(visibles).map(([jour, duJour]) => (
                <section key={jour} aria-label={`Vols du ${dateLongue(jour)}`} className="space-y-2">
                  <h2 className="flex justify-between text-sm font-semibold">
                    <span className="first-letter:uppercase">{dateLongue(jour)}</span>
                    <span className="font-normal text-text-muted">
                      {duJour.length} vol{duJour.length > 1 && 's'}
                    </span>
                  </h2>
                  {duJour.map((v) => (
                    <LigneVol key={v.id} v={v} maintenant={maintenant} />
                  ))}
                </section>
              ))}
            </div>
          )
        }}
      </QueryState>
    </>
  )
}

export function VolsPage() {
  const maintenant = useMaintenant()
  const [ajout, setAjout] = useState(false)
  // Onglet et filtre sont dans l'adresse : le tableau de bord ouvre /vols?etat=en-l-air. Sans `vue` : en cours.
  const [params, setParams] = useSearchParams()
  const p = usePeriode()
  const passes = params.has('vue')

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-[650] tracking-[-0.02em]">Suivi des vols</h1>
          <p className="mt-1 text-sm text-text-muted">
            {passes
              ? 'Historique : tous les vols de la période. Touchez un vol pour voir sa fiche. Heures UTC (Z).'
              : "Vols du jour et tous ceux qui ne sont pas terminés, même d'un autre jour. Heures UTC (Z)."}
          </p>
        </div>
        {!ajout && (
          <Button className="shrink-0" onClick={() => setAjout(true)}>
            Nouveau vol
          </Button>
        )}
      </div>
      {ajout && <FormulaireVol onFini={() => setAjout(false)} />}

      <ChoixPeriode
        vue={passes ? p.vue : null}
        direct={{ nom: 'En cours', onOuvrir: () => setParams({}, { replace: true }) }}
        du={p.dates.du}
        au={p.dates.au}
        libelle={p.erreur ? '' : libellePeriode(p.vue, p.dates)}
        onVue={p.changerVue}
        onDates={p.changerDates}
        onDecaler={p.decaler}
        onAujourdhui={p.aujourdhui}
      />

      {!passes ? (
        <VolsEnCours maintenant={maintenant} />
      ) : p.erreur ? (
        <Alerte>{p.erreur}</Alerte>
      ) : (
        <VolsPasses dates={p.dates} maintenant={maintenant} />
      )}
    </div>
  )
}
