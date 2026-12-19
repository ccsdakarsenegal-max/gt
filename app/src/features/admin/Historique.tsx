import { useDeferredValue, useState } from 'react'
import { Button, Card, EmptyState, Input, QueryState, SkeletonText } from '@/components/ui'
import { useHistorique } from '@/hooks/useAdmin'
import { cn } from '@/lib/cn'
import { heureZ } from '@/lib/temps'
import { CATEGORIES, type Categorie } from '@/services/admin.service'
import { Choix } from './Choix'

const PAGE = 50

export function Historique() {
  const [categorie, setCategorie] = useState<Categorie>('tout')
  const [recherche, setRecherche] = useState('')
  const [limite, setLimite] = useState(PAGE)
  const historique = useHistorique(categorie, useDeferredValue(recherche.trim()), limite)

  return (
    <section aria-label="Historique" className="space-y-4">
      <p className="text-sm text-text-muted">
        Actions d'administration tirées de la main courante : rien ne se modifie ni ne s'efface. Heures en UTC (Z).
      </p>
      <Input
        label="Rechercher"
        type="search"
        placeholder="Matricule, nom, poste"
        className="bg-surface"
        value={recherche}
        onChange={(e) => {
          setRecherche(e.target.value)
          setLimite(PAGE)
        }}
      />
      <Choix
        nom="Type d'action"
        options={CATEGORIES}
        valeur={categorie}
        onChange={(c) => {
          setCategorie(c)
          setLimite(PAGE)
        }}
      />
      <QueryState
        query={historique}
        skeleton={
          <Card>
            <SkeletonText lines={6} />
          </Card>
        }
        isEmpty={(l) => l.length === 0}
        empty={<EmptyState title="Aucune action ne correspond" />}
      >
        {(liste) => (
          <>
            <Card className="p-0!">
              <ol>
                {liste.map((e) => (
                  <li
                    key={e.id}
                    className="flex gap-3 px-4 py-3 shadow-[0_1px_0_var(--color-border)] last:shadow-none sm:px-5"
                  >
                    <time dateTime={e.horodatage} className="w-20 shrink-0 font-mono text-xs leading-5">
                      <span className="block text-text-muted">{new Date(e.horodatage).toISOString().slice(0, 10)}</span>
                      <span className="text-sm font-semibold">{heureZ(e.horodatage)}</span>
                    </time>
                    <p className={cn('min-w-0 flex-1 text-[15px] break-words', e.important && 'font-semibold')}>
                      {e.texte}
                    </p>
                  </li>
                ))}
              </ol>
            </Card>
            {liste.length >= limite && (
              <Button
                variant="secondary"
                className="w-full bg-surface"
                loading={historique.isFetching}
                onClick={() => setLimite((l) => l + PAGE)}
              >
                Afficher plus
              </Button>
            )}
          </>
        )}
      </QueryState>
    </section>
  )
}
