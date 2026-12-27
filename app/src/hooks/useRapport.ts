import { useQuery } from '@tanstack/react-query'
import type { Bornes } from '@/lib/periode'
import { rapportService } from '@/services/rapport.service'

/** `null` tant que les dates saisies sont invalides : rien n'est demandé à la base. */
export const useRapport = (b: Bornes | null) =>
  useQuery({
    queryKey: ['rapport', b?.du, b?.au],
    queryFn: () => rapportService.charger(b!),
    enabled: !!b,
    refetchInterval: 60_000,
  })
