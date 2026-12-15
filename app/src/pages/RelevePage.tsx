import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Alerte, Button, Card, EmptyState, QueryState, SkeletonText } from '@/components/ui'
import {
  useJournal,
  usePostes,
  usePrendreConnaissance,
  useRadios,
  useReleves,
  useSignerReleve,
  useVols,
} from '@/hooks/useSalle'
import { heureZ, signature } from '@/lib/temps'
import { Pastille } from '@/features/salle/Pastille'
import { redigerReleve, type Releve } from '@/services/releve.service'
import type { Moi } from '@/services/session.service'

function NouvelleReleve() {
  const postes = usePostes()
  const radios = useRadios()
  const vols = useVols()
  const journal = useJournal()
  const signer = useSignerReleve()
  const [aSuivre, setASuivre] = useState('')
  const [confirmer, setConfirmer] = useState(false)
  const pret = postes.data && radios.data && vols.data && journal.data
  const contenu = pret
    ? redigerReleve({ postes: postes.data!, radios: radios.data!, vols: vols.data!, journal: journal.data!, aSuivre })
    : ''

  return (
    <Card className="space-y-4">
      <h2 className="text-base font-semibold">Générer la relève (chef de salle sortant)</h2>
      <label className="block space-y-2">
        <span className="text-[13px] font-semibold">Points à suivre</span>
        <textarea
          value={aSuivre}
          onChange={(e) => setASuivre(e.target.value)}
          rows={3}
          maxLength={3000}
          className="w-full rounded-control bg-muted px-3.5 py-3 text-base outline-none focus:bg-surface focus:shadow-[inset_0_0_0_2px_var(--color-brand)]"
        />
      </label>
      {pret ? (
        <pre className="max-h-80 overflow-auto rounded-control bg-muted p-3.5 font-mono text-xs whitespace-pre-wrap">
          {contenu}
        </pre>
      ) : (
        <SkeletonText lines={8} />
      )}
      {signer.isError && <Alerte>{signer.error.message}</Alerte>}
      {confirmer ? (
        <div className="space-y-2">
          <p className="text-sm font-semibold">Signer libère tous les postes pour la vacation suivante.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setConfirmer(false)}>
              Annuler
            </Button>
            <Button
              loading={signer.isPending}
              onClick={() => signer.mutate(contenu, { onSuccess: () => (setConfirmer(false), setASuivre('')) })}
            >
              Signer
            </Button>
          </div>
        </div>
      ) : (
        <Button disabled={!pret} onClick={() => setConfirmer(true)} className="w-full sm:w-auto">
          Signer la relève
        </Button>
      )}
    </Card>
  )
}

function CarteReleve({ r, moi }: { r: Releve; moi: Moi }) {
  const prendre = usePrendreConnaissance()
  const [ouverte, setOuverte] = useState(!r.pris_connaissance_le)
  const enAttente = !r.pris_connaissance_le
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="text-sm">
          <p className="font-semibold">
            {r.genere_le.slice(0, 10)} · {heureZ(r.genere_le)} · signée par {signature(r.sortant)}
          </p>
          <p className="text-text-muted">
            {enAttente
              ? 'En attente de prise de connaissance par l’entrant'
              : `Prise de connaissance à ${heureZ(r.pris_connaissance_le!)} par ${signature(r.entrant)}`}
          </p>
        </div>
        {enAttente ? <Pastille ton="rouge">À prendre</Pastille> : <Pastille ton="vert">Transmise</Pastille>}
      </div>
      <button type="button" className="h-11 text-sm font-semibold underline" onClick={() => setOuverte((o) => !o)}>
        {ouverte ? 'Masquer le compte rendu' : 'Voir le compte rendu'}
      </button>
      {ouverte && (
        <pre className="max-h-96 overflow-auto rounded-control bg-muted p-3.5 font-mono text-xs whitespace-pre-wrap">
          {r.contenu}
        </pre>
      )}
      {enAttente && (
        <>
          {prendre.isError && <Alerte>{prendre.error.message}</Alerte>}
          <Button
            className="w-full sm:w-auto"
            loading={prendre.isPending}
            disabled={moi.id === r.sortant_id}
            onClick={() => prendre.mutate(r.id)}
          >
            J’ai pris connaissance (entrant)
          </Button>
        </>
      )}
    </Card>
  )
}

export function RelevePage() {
  const moi = useOutletContext<Moi>()
  const releves = useReleves()
  const chef = moi.role === 'chef_de_salle' || moi.role === 'admin'
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-[650] tracking-[-0.02em]">Relève</h1>
        <p className="mt-1 text-sm text-text-muted">
          Le sortant signe, l’entrant prend connaissance. Rien ne se modifie ensuite.
        </p>
      </div>
      {chef && <NouvelleReleve />}
      <QueryState
        query={releves}
        skeleton={
          <Card>
            <SkeletonText lines={4} />
          </Card>
        }
        isEmpty={(l) => l.length === 0}
        empty={<EmptyState title="Aucune relève" description="La première relève signée apparaîtra ici." />}
      >
        {(liste) => (
          <div className="space-y-3">
            {liste.map((r) => (
              <CarteReleve key={r.id} r={r} moi={moi} />
            ))}
          </div>
        )}
      </QueryState>
    </div>
  )
}
