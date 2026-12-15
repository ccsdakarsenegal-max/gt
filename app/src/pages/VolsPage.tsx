import { useState, type FormEvent } from 'react'
import { Alerte, Button, Card, EmptyState, Input, QueryState, Select, Skeleton } from '@/components/ui'
import { useCreerVol, useModifierVol, useVols } from '@/hooks/useSalle'
import { cn } from '@/lib/cn'
import { Pastille } from '@/features/salle/Pastille'
import {
  ESCADRONS,
  estEnRetard,
  FPL,
  jourUtc,
  PHASES,
  TAGS,
  validerVol,
  type NouveauVol,
  type Vol,
} from '@/services/vols.service'

const PETIT_SELECT =
  'h-11 w-full rounded-control bg-muted px-2.5 text-sm font-semibold outline-none focus:bg-surface focus:shadow-[inset_0_0_0_2px_var(--color-brand)]'

function FormulaireVol({ onFini }: { onFini: () => void }) {
  const creer = useCreerVol()
  const [erreurs, setErreurs] = useState<ReturnType<typeof validerVol>>({})

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const v = (k: string) => String(f.get(k) ?? '').trim()
    const vol: NouveauVol = {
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
        <h2 className="text-base font-semibold">Nouveau vol · {jourUtc()}</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Input name="indicatif" label="Indicatif" autoCapitalize="characters" error={erreurs.indicatif} />
          <Input
            name="immatriculation"
            label="Immatriculation"
            autoCapitalize="characters"
            error={erreurs.immatriculation}
          />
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

function CarteVol({ v }: { v: Vol }) {
  const modifier = useModifierVol()
  const retard = estEnRetard(v)
  const annule = v.phase === 'Annulé'
  return (
    <Card className={cn('space-y-3', annule && 'opacity-60')}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className={cn('font-mono text-lg font-bold', annule && 'line-through')}>{v.indicatif}</p>
          <p className="truncate text-xs text-text-muted">
            {[v.immatriculation, v.escadron, v.aeronef, v.mission].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          {v.tag && <Pastille ton="noir">{v.tag}</Pastille>}
          {retard && <Pastille ton="rouge">Retard</Pastille>}
          {v.phase === 'Dérouté' && <Pastille ton="rouge">Dérouté</Pastille>}
          {v.phase === 'Atterri' && <Pastille ton="vert">Atterri</Pastille>}
        </div>
      </div>
      <p className="font-mono text-sm">
        {v.depart} → {v.arrivee} · H/DEP <strong>{v.h_dep.slice(0, 5).replace(':', '')}Z</strong>
        {v.h_att && (
          <>
            {' '}
            · H/ATT <strong>{v.h_att.slice(0, 5).replace(':', '')}Z</strong>
          </>
        )}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1 text-xs font-semibold text-text-muted">
          Phase
          <select
            className={PETIT_SELECT}
            value={v.phase}
            disabled={modifier.isPending}
            onChange={(e) => modifier.mutate({ id: v.id, champs: { phase: e.target.value as Vol['phase'] } })}
          >
            {PHASES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs font-semibold text-text-muted">
          FPL
          <select
            className={PETIT_SELECT}
            value={v.fpl}
            disabled={modifier.isPending}
            onChange={(e) => modifier.mutate({ id: v.id, champs: { fpl: e.target.value as Vol['fpl'] } })}
          >
            {FPL.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
      </div>
      {modifier.isError && <Alerte>{modifier.error.message}</Alerte>}
    </Card>
  )
}

export function VolsPage() {
  const vols = useVols()
  const [ajout, setAjout] = useState(false)
  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-[650] tracking-[-0.02em]">Vols du jour</h1>
          <p className="mt-1 text-sm text-text-muted">
            Retard signalé 15 min après l'H/DEP. Un vol ne se supprime pas : « Annulé ».
          </p>
        </div>
        {!ajout && <Button onClick={() => setAjout(true)}>Nouveau vol</Button>}
      </div>
      {ajout && <FormulaireVol onFini={() => setAjout(false)} />}
      <QueryState
        query={vols}
        skeleton={
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-48 rounded-card" />
            ))}
          </div>
        }
        isEmpty={(l) => l.length === 0}
        empty={<EmptyState title="Aucun vol aujourd'hui" description="Saisissez le premier vol de la journée." />}
      >
        {(liste) => (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {liste.map((v) => (
              <CarteVol key={v.id} v={v} />
            ))}
          </div>
        )}
      </QueryState>
    </div>
  )
}
