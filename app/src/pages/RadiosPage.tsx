import { useState } from 'react'
import { Alerte, Button, Card, QueryState, Skeleton } from '@/components/ui'
import { useMajRadio, useRadios } from '@/hooks/useSalle'
import { heureZ, signature } from '@/lib/temps'
import { Pastille } from '@/features/salle/Pastille'
import type { EtatRadio, Radio } from '@/services/radios.service'

const LIBELLE: Record<EtatRadio, [string, 'neutre' | 'vert' | 'rouge']> = {
  non_verifiee: ['Non vérifiée', 'neutre'],
  ok: ['OK', 'vert'],
  panne: ['Panne', 'rouge'],
}

function LigneRadio({ r }: { r: Radio }) {
  const maj = useMajRadio()
  const [obs, setObs] = useState(r.observation)
  const [mot, ton] = LIBELLE[r.etat]
  const envoyer = (etat: EtatRadio) => maj.mutate({ code: r.code, etat, observation: obs })

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-lg font-bold">{r.code}</span>
        <Pastille ton={ton}>{mot}</Pastille>
      </div>
      <p className="text-xs text-text-muted">
        {r.controle_le ? `Contrôlée à ${heureZ(r.controle_le)} par ${signature(r.controleur)}` : 'Jamais contrôlée'}
      </p>
      <input
        aria-label={`Observation ${r.code}`}
        placeholder="Observation (obligatoire si panne)"
        value={obs}
        onChange={(e) => setObs(e.target.value)}
        className="h-11 w-full rounded-control bg-muted px-3 text-sm outline-none focus:bg-surface focus:shadow-[inset_0_0_0_2px_var(--color-brand)]"
      />
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="secondary"
          loading={maj.isPending && maj.variables?.etat === 'ok'}
          onClick={() => envoyer('ok')}
        >
          OK
        </Button>
        <Button
          variant="danger"
          loading={maj.isPending && maj.variables?.etat === 'panne'}
          onClick={() => envoyer('panne')}
        >
          Panne
        </Button>
      </div>
      {maj.isError && <Alerte>{maj.error.message}</Alerte>}
    </Card>
  )
}

export function RadiosPage() {
  const radios = useRadios()
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-[650] tracking-[-0.02em]">Radios</h1>
        <p className="mt-1 text-sm text-text-muted">
          Mise à jour par le SMO armé ou le chef de salle. Chaque panne va en main courante.
        </p>
      </div>
      <QueryState
        query={radios}
        skeleton={
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-44 rounded-card" />
            ))}
          </div>
        }
      >
        {(liste) => (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {liste.map((r) => (
              <LigneRadio key={r.code} r={r} />
            ))}
          </div>
        )}
      </QueryState>
    </div>
  )
}
