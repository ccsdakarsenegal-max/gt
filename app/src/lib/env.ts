// Variables d'environnement (préfixe VITE_ obligatoire pour être lues côté navigateur).
// Ne jamais mettre de clé secrète ici : tout ce qui est VITE_* est public.
export const env = {
  neonAuthUrl: import.meta.env.VITE_NEON_AUTH_URL as string | undefined,
  neonDataApiUrl: import.meta.env.VITE_NEON_DATA_API_URL as string | undefined,
  sentryDsn: import.meta.env.VITE_SENTRY_DSN as string | undefined,
  appEnv: (import.meta.env.MODE ?? 'development') as string,
}

/** Mode démo : sans Neon configuré, les services renvoient des données fictives. */
export const isDemoMode = !env.neonAuthUrl || !env.neonDataApiUrl
