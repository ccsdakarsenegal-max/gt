import * as Sentry from '@sentry/react'
import { env } from './env'

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g
const PHONE = /\+?\d[\d\s.-]{7,}\d/g

/** Masque emails et numéros dans les textes envoyés à Sentry (cf. section Juridique). */
function scrub(text?: string) {
  return text?.replace(EMAIL, '[email]').replace(PHONE, '[tel]')
}

export function initSentry() {
  if (!env.sentryDsn) return // pas de DSN = Sentry désactivé (dev local)
  Sentry.init({
    dsn: env.sentryDsn,
    environment: env.appEnv,
    release: import.meta.env.VITE_RELEASE as string | undefined, // = hash du commit, injecté par la CI
    tracesSampleRate: env.appEnv === 'production' ? 0.2 : 1,
    integrations: [Sentry.browserTracingIntegration()],
    beforeSend(event) {
      if (event.message) event.message = scrub(event.message)
      event.exception?.values?.forEach((v) => (v.value = scrub(v.value)))
      if (event.user) event.user = { id: event.user.id } // jamais d'email ni d'IP
      return event
    },
  })
}
