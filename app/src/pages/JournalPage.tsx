import { useState, type FormEvent } from 'react'
import { Alerte, Button, Card, EmptyState, QueryState, SkeletonText } from '@/components/ui'
import { useEcrireJournal, useJournal } from '@/hooks/useSalle'
import { cn } from '@/lib/cn'
import { heureZ, signature } from '@/lib/temps'
import { Pastille } from '@/features/salle/Pastille'

export function JournalPage() {
  const journal = useJournal()
  const ecrire = useEcrireJournal()
  const [texte, setTexte] = useState('')
  const [important, setImportant] = useState(false)

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    ecrire.mutate(
      { texte, important },
      {
        onSuccess: () => {
          setTexte('')
          setImportant(false)
        },
      },
    )
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-[650] tracking-[-0.02em]">Main courante</h1>
        <p className="mt-1 text-sm text-text-muted">
          Ajout seul : une entrée ne se modifie ni ne s'efface. Heures en UTC (Z), heure du serveur.
        </p>
      </div>

      <Card>
        <form onSubmit={onSubmit} className="space-y-3">
          <label htmlFor="entree" className="text-[13px] font-semibold">
            Nouvelle entrée
          </label>
          <textarea
            id="entree"
            value={texte}
            onChange={(e) => setTexte(e.target.value)}
            maxLength={1000}
            rows={3}
            required
            className="w-full rounded-control bg-muted px-3.5 py-3 text-base outline-none focus:bg-surface focus:shadow-[inset_0_0_0_2px_var(--color-brand)]"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-semibold">
              <input
                type="checkbox"
                checked={important}
                onChange={(e) => setImportant(e.target.checked)}
                className="size-5 accent-danger"
              />
              Important
            </label>
            <Button type="submit" loading={ecrire.isPending} disabled={!texte.trim()}>
              Inscrire
            </Button>
          </div>
          {ecrire.isError && <Alerte>{ecrire.error.message}</Alerte>}
        </form>
      </Card>

      <QueryState
        query={journal}
        skeleton={
          <Card>
            <SkeletonText lines={6} />
          </Card>
        }
        isEmpty={(l) => l.length === 0}
        empty={<EmptyState title="Main courante vide" description="Les entrées de la vacation s'afficheront ici." />}
      >
        {(liste) => (
          <Card className="p-0">
            <ol>
              {liste.map((e) => (
                <li
                  key={e.id}
                  className={cn(
                    'flex gap-3 px-4 py-3 shadow-[0_1px_0_var(--color-border)] last:shadow-none sm:px-5',
                    e.important && 'bg-danger-soft',
                  )}
                >
                  <time dateTime={e.horodatage} className="w-14 shrink-0 pt-0.5 font-mono text-sm font-semibold">
                    {heureZ(e.horodatage)}
                  </time>
                  <div className="min-w-0 flex-1">
                    <p className={cn('text-[15px] break-words', e.important && 'font-semibold text-danger-text')}>
                      {e.texte}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-text-muted">
                      {signature(e.auteur)}
                      {e.type === 'auto' && <Pastille>Auto</Pastille>}
                      {e.important && <Pastille ton="rouge">Important</Pastille>}
                      <span>{new Date(e.horodatage).toISOString().slice(0, 10)}</span>
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        )}
      </QueryState>
    </div>
  )
}
