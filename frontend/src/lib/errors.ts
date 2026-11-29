import type { ApiError } from './api'
import type { MessageKey, Vars } from '../i18n/i18n'

type T = (key: MessageKey, vars?: Vars) => string
type Has = (key: string) => key is MessageKey

/** The translated sentence for an API error code, falling back to a generic one. */
export function errorMessage(err: ApiError | null, t: T, has: Has): string {
  const key = err ? `errors.${err.code}` : ''
  return err && has(key) ? t(key) : t('errors.generic')
}

/** Field errors in the current language: our own sentence per field, else the server's text. */
export function fieldMessages(err: ApiError, t: T, has: Has): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [name, serverText] of Object.entries(err.fields ?? {})) {
    const key = `fieldErr.${name}`
    out[name] = has(key) ? t(key) : serverText
  }
  return out
}
