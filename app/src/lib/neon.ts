import { createClient } from '@neon/neon-js'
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
