import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Alerte, Button, Card, QueryState, Skeleton, SkeletonText } from '@/components/ui'
import { Barres } from '@/features/rapport/Barres'
import { ChoixPeriode } from '@/features/rapport/ChoixPeriode'
import { Pastille } from '@/features/salle/Pastille'
import { useMaintenant } from '@/hooks/useMaintenant'
import { useRapport } from '@/hooks/useRapport'
import { bornes, decaler, erreurBornes, estJour, libellePeriode, VUES, type Bornes, type Vue } from '@/lib/periode'
import { duree, heureZ, jourCourt } from '@/lib/temps'
import { echue, noteOuverte } from '@/services/feuille.service'
import { preparerRapport, type NoteDatee, type Rapport } from '@/services/rapport.service'
import { ETATS, etatVol, jourUtc } from '@/services/vols.service'

/** La période est dans l'adresse : elle survit au rechargement et le lien se partage. */
function usePeriode() {
  const [p, setP] = useSearchParams()
  const vueLue = p.get('vue')
  const vue: Vue = vueLue && Object.hasOwn(VUES, vueLue) ? (vueLue as Vue) : 'semaine'
  const jour = p.get('jour')
  const repere = estJour(jour) ? jour : jourUtc()
  const libre = vue === 'periode'
  const dates = libre ? { du: p.get('du') ?? '', au: p.get('au') ?? '' } : bornes(vue, repere)
  const aller = (champs: Record<string, string>) => setP(champs, { replace: true })
  return {
    vue,
    dates,
    erreur: erreurBornes(dates),
    changerVue: (v: Vue) =>
      // Passer en période libre part des dates affichées ; revenir garde le début de la période.
      aller(v === 'periode' ? { vue: v, ...dates } : { vue: v, jour: libre && estJour(dates.du) ? dates.du : repere }),
    changerDates: (d: Partial<Bornes>) => aller({ vue, ...dates, ...d }),
    decaler: libre ? undefined : (sens: 1 | -1) => aller({ vue, jour: decaler(vue, repere, sens) }),
    aujourdhui: () => aller({ vue, jour: jourUtc() }),
  }
}

function Rubrique({ titre, vide, children }: { titre: string; vide: boolean; children: ReactNode }) {
  return (
    <Card className="space-y-2 print:rounded-none print:p-0">
      <h2 className="text-base font-semibold">{titre}</h2>
      {vide ? <p className="text-sm text-text-muted">Néant</p> : children}
    </Card>
  )
}

function Chiffre({ nom, valeur, detail }: { nom: string; valeur: ReactNode; detail?: string }) {
  return (
    <Card className="p-4 print:p-0">
      <p className="text-xs text-text-muted">{nom}</p>
      <p className="mt-1 text-2xl font-[650]">{valeur}</p>
      {detail && <p className="mt-1 text-xs text-text-muted">{detail}</p>}
    </Card>
  )
}

function ListeNotes({ notes, maintenant }: { notes: NoteDatee[]; maintenant: Date }) {
  return (
    <ul className="divide-y divide-border">
      {notes.map((n) => (
        <li key={n.id} className="flex items-start justify-between gap-3 py-2">
          <div className="min-w-0">
            <p className="text-sm break-words">{n.texte}</p>
            <p className="text-xs text-text-muted">
              {[n.echeance && `échéance ${jourCourt(n.echeance)}`, n.responsable, n.haute && 'priorité haute']
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          {n.statut === 'Faite' ? (
            <Pastille ton="vert">Faite le {jourCourt(n.maj_le)}</Pastille>
          ) : noteOuverte(n) && echue(n.echeance, maintenant) ? (
            <Pastille ton="rouge">En retard</Pastille>
          ) : (
            <Pastille>{n.statut}</Pastille>
          )}
        </li>
      ))}
    </ul>
  )
}

function Contenu({ r, maintenant }: { r: Rapport; maintenant: Date }) {
  const barres = (champ: 'vols' | 'faites') =>
    r.tranches.map((t) => ({
      cle: t.du,
      court: t.court,
      nom: t.du === t.au ? jourCourt(t.du) : `${jourCourt(t.du)} au ${jourCourt(t.au)}`,
      valeur: t[champ],
    }))
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Chiffre
          nom="Vols"
          valeur={r.vols.length}
          detail={`${r.atterris} atterri(s) · ${r.annules} annulé(s) en plus`}
        />
        <Chiffre
          nom="Temps de vol"
          valeur={duree(r.minutesDeVol)}
          detail={r.sansHeures ? `${r.sansHeures} vol(s) sans heures réelles, non compté(s)` : 'vols atterris'}
        />
        <Chiffre nom="Actions faites" valeur={r.faites.length} detail={`${r.creees} créée(s) sur la période`} />
        <Chiffre nom="Actions en retard" valeur={r.enRetard.length} detail="à ce jour" />
      </div>

      {r.tranches.length > 1 && (
        <div className="grid gap-3 lg:grid-cols-2">
          <Barres titre={`Vols par ${r.pas}`} barres={barres('vols')} />
          <Barres titre={`Actions faites par ${r.pas}`} barres={barres('faites')} />
        </div>
      )}

      <Rubrique titre="Échéances de la période" vide={!r.echeances.length}>
        <ListeNotes notes={r.echeances} maintenant={maintenant} />
      </Rubrique>
      <Rubrique titre="Actions faites" vide={!r.faites.length}>
        <ListeNotes notes={r.faites} maintenant={maintenant} />
      </Rubrique>
      <Rubrique titre="Toutes les actions en retard à ce jour" vide={!r.enRetard.length}>
        <ListeNotes notes={r.enRetard} maintenant={maintenant} />
      </Rubrique>
      <Rubrique titre="Axes : avancement à ce jour" vide={!r.axes.length}>
        <ul className="space-y-3">
          {r.axes.map((a) => (
            <li key={a.id} className="space-y-1">
              <div className="flex justify-between gap-3 text-sm">
                <span className="min-w-0 break-words">{a.titre}</span>
                <b className="tabular-nums">{a.avancement} %</b>
              </div>
              <progress className="h-2 w-full accent-brand" max={100} value={a.avancement} aria-label={a.titre} />
            </li>
          ))}
        </ul>
      </Rubrique>
      <Rubrique titre="EVASAN et SAR" vide={!r.prioritaires.length}>
        <ul className="space-y-1">
          {r.prioritaires.map((v) => (
            <li key={v.id} className="font-mono text-xs">
              {jourCourt(v.jour)} {v.h_dep.slice(0, 5).replace(':', '')}Z · {v.tag} · <b>{v.indicatif}</b> {v.depart}→
              {v.arrivee_reelle || v.arrivee} · {ETATS[etatVol(v, maintenant)]}
            </li>
          ))}
        </ul>
      </Rubrique>
      <Rubrique titre="Détresses" vide={!r.detresses.length}>
        <ul className="space-y-1 text-sm">
          {r.detresses.map((d) => (
            <li key={d.id}>
              <span className="font-mono">
                {jourCourt(d.ouverte_le)} {heureZ(d.ouverte_le)}
              </span>{' '}
              {d.close_le ? d.resume : <b>En cours</b>}
            </li>
          ))}
        </ul>
      </Rubrique>
      <Rubrique titre="Événements importants" vide={!r.evenements.length}>
        <ul className="space-y-1 text-sm">
          {r.evenements.map((e) => (
            <li key={e.id} className="break-words">
              <span className="font-mono">
                {jourCourt(e.horodatage)} {heureZ(e.horodatage)}
              </span>{' '}
              {e.texte}
            </li>
          ))}
        </ul>
      </Rubrique>
    </>
  )
}

RapportPage.Skeleton = function RapportSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} className="space-y-2 p-4">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-7 w-14" />
            <Skeleton className="h-3 w-full" />
          </Card>
        ))}
      </div>
      <Card>
        <SkeletonText lines={6} />
      </Card>
    </div>
  )
}

export function RapportPage() {
  const p = usePeriode()
  const maintenant = useMaintenant(60_000)
  const rapport = useRapport(p.erreur ? null : p.dates)
  const libelle = p.erreur ? '' : libellePeriode(p.vue, p.dates)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-[650] tracking-[-0.02em]">Rapport d’activité</h1>
          <p className="mt-1 text-sm text-text-muted">
            {libelle && `${libelle} · `}situation à {heureZ(maintenant)} (jours UTC)
          </p>
        </div>
        <Button className="print:hidden" disabled={!rapport.data} onClick={() => window.print()}>
          Imprimer
        </Button>
      </div>
      <ChoixPeriode
        vue={p.vue}
        du={p.dates.du}
        au={p.dates.au}
        libelle={libelle}
        onVue={p.changerVue}
        onDates={p.changerDates}
        onDecaler={p.decaler}
        onAujourdhui={p.aujourdhui}
      />
      {p.erreur ? (
        <Alerte>{p.erreur}</Alerte>
      ) : (
        <QueryState query={rapport} skeleton={<RapportPage.Skeleton />}>
          {(d) => <Contenu r={preparerRapport(d, p.dates, maintenant)} maintenant={maintenant} />}
        </QueryState>
      )}
    </div>
  )
}
