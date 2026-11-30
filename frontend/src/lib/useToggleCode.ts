import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useI18n } from '../i18n/i18n'
import { api, ApiError } from './api'
import { keys } from './codes'
import type { Code } from './codes'
import { errorMessage } from './errors'
import { useToast } from './toast'

/** Switching a code on or off, the same everywhere: switching off asks first, because print is already out there. */
export function useToggleCode(code: Code) {
  const { t, has } = useI18n()
  const toast = useToast()
  const qc = useQueryClient()
  const mutation = useMutation({
    mutationFn: async (active: boolean) =>
      (await api<{ code: Code }>(`/codes/${code.id}/toggle`, { method: 'POST', body: { active } })).code,
    onSuccess: (updated) => {
      // Only the switch changes: the editor may hold unsaved work built on the rest of the cached code.
      qc.setQueryData<Code>(keys.code(code.id), (old) => (old ? { ...old, isActive: updated.isActive } : old))
      return qc.invalidateQueries({ queryKey: keys.codes, exact: true })
    },
    onError: (err) => toast.show(errorMessage(err instanceof ApiError ? err : null, t, has), 'error'),
  })

  return {
    pending: mutation.isPending,
    toggle(active: boolean) {
      if (mutation.isPending) return
      if (!active && !window.confirm(t('dash.confirmOff', { name: code.name }))) return
      mutation.mutate(active)
    },
  }
}
