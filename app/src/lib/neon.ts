import { createClient } from '@neon/neon-js'
import { toAppError } from './errors'
import { env, isDemoMode } from './env'

// Client unique (Better Auth + Data API). Seuls les services (src/services) l'importent.
// Le JWT de l'utilisateur est joint à chaque requête : la RLS Postgres fait la sécurité.
export const neon = isDemoMode
  ? null
  : createClient({ auth: { url: env.neonAuthUrl! }, dataApi: { url: env.neonDataApiUrl! } })

export function requireNeon() {
  if (!neon) throw new Error('Neon non configuré : renseigner .env.local (voir .env.example).')
  return neon
}

/** Résultat d'une requête Data API : renvoie `data` ou lève une AppError lisible. */
// Sans types générés, le client devine mal les jointures (tableau au lieu d'objet) : le type attendu est donné par l'appelant.
export async function resultat<T>(requete: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await requete
  if (error) throw toAppError(error)
  return data as T
}
