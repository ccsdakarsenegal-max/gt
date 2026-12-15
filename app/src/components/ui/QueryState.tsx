import type { ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { DelayedSkeleton } from './Skeleton'
import { ErrorState } from './ErrorState'

type Props<T> = {
  query: UseQueryResult<T>
  /** Skeleton à la forme exacte du contenu final. */
  skeleton: ReactNode
  /** Affiché quand isEmpty(data) est vrai. */
  empty?: ReactNode
  isEmpty?: (data: T) => boolean
  children: (data: T) => ReactNode
}

/** Gère les 4 états de tout écran de données : chargement, erreur, vide, données. */
export function QueryState<T>({ query, skeleton, empty, isEmpty, children }: Props<T>) {
  if (query.isPending) return <DelayedSkeleton>{skeleton}</DelayedSkeleton>
  if (query.isError) {
    return <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />
  }
  if (empty && isEmpty?.(query.data)) return <>{empty}</>
  return <>{children(query.data)}</>
}
