import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../../lib/api'
import { useI18n } from '../../i18n/i18n'
import { useToast } from '../../lib/toast'
import { errorMessage, fieldMessages } from '../../lib/errors'

/**
 * Shared submit handling for the account screens: server field errors go next to their inputs
 * (and focus moves to the first one); every other error becomes a translated toast.
 */
export function useAuthForm(submit: (values: Record<string, string>) => Promise<void>) {
  const { t, has } = useI18n()
  const toast = useToast()
  const [fields, setFields] = useState<Record<string, string>>({})
  const [pending, setPending] = useState(false)

  const onSubmit = useCallback(
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      if (pending) return
      const form = e.currentTarget
      const values = Object.fromEntries(Array.from(new FormData(form).entries()).map(([k, v]) => [k, String(v)]))
      setFields({})
      setPending(true)
      try {
        await submit(values)
      } catch (err) {
        const apiErr = err instanceof ApiError ? err : null
        if (apiErr?.fields && Object.keys(apiErr.fields).length) {
          const msgs = fieldMessages(apiErr, t, has)
          setFields(msgs)
          const first = Object.keys(msgs).find((name) => form.elements.namedItem(name))
          if (first) requestAnimationFrame(() => (form.elements.namedItem(first) as HTMLElement | null)?.focus())
        } else {
          toast.show(errorMessage(apiErr, t, has), 'error')
        }
      } finally {
        setPending(false)
      }
    },
    [pending, submit, t, has, toast],
  )

  return { fields, pending, onSubmit }
}
