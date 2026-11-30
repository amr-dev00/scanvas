import type { ApiError } from './api'
import type { MessageKey, Vars } from '../i18n/i18n'

type T = (key: MessageKey, vars?: Vars) => string
type Has = (key: string) => key is MessageKey

/** The translated sentence for an API error code, falling back to a generic one. */
export function errorMessage(err: ApiError | null, t: T, has: Has): string {
  const key = err ? `errors.${err.code}` : ''
  return err && has(key) ? t(key) : t('errors.generic')
}

/** The sentence for one field's validation code from the API (`required`, `too_long`, …). */
export function valMessage(code: string, t: T, has: Has): string {
  const key = `valErr.${code}`
  return has(key) ? t(key) : t('valErr.invalid')
}

/** For saving from a screen with no fields to mark: the first thing the server objected to, in words. */
export function saveProblem(err: ApiError | null, t: T, has: Has): string {
  const first = err?.code === 'VALIDATION_FAILED' ? Object.values(err.fields ?? {})[0] : undefined
  return first ? valMessage(first, t, has) : errorMessage(err, t, has)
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
