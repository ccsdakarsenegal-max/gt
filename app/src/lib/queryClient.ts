import { QueryCache, QueryClient, MutationCache } from '@tanstack/react-query'
import { reportError } from './errors'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // une page déjà vue s'affiche instantanément pendant 30 s
      gcTime: 5 * 60_000,
      retry: 1,
      refetchOnWindowFocus: true,
    },
  },
  queryCache: new QueryCache({ onError: (e) => reportError(e) }),
  mutationCache: new MutationCache({ onError: (e) => reportError(e) }),
})
