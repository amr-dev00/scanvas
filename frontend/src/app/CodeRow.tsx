import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { useI18n } from '../i18n/i18n'
import { api, ApiError } from '../lib/api'
import { keys } from '../lib/codes'
import type { Code } from '../lib/codes'
import { errorMessage } from '../lib/errors'
import { useToast } from '../lib/toast'
import { useToggleCode } from '../lib/useToggleCode'
import { ActiveSwitch } from './ActiveSwitch'

export function CodeRow({ code }: { code: Code }) {
  const { t, has } = useI18n()
  const toast = useToast()
  const qc = useQueryClient()
  const toggle = useToggleCode(code)
  const hosted = code.kind === 'hosted'

  const remove = useMutation({
    mutationFn: () => api(`/codes/${code.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.removeQueries({ queryKey: keys.code(code.id) })
      return qc.invalidateQueries({ queryKey: keys.codes, exact: true })
    },
    onError: (err) => toast.show(errorMessage(err instanceof ApiError ? err : null, t, has), 'error'),
  })

  function confirmRemove() {
    if (remove.isPending) return
    if (window.confirm(t(hosted ? 'dash.confirmDeleteHosted' : 'dash.confirmDelete', { name: code.name }))) remove.mutate()
  }

  return (
    <li className="code-row">
      <div className="code-main">
        <h2 className="h3">
          <bdi>{code.name}</bdi>
        </h2>
        <p className="code-meta muted">
          <span>{t(`type.${code.type}`)}</span>
          <span>{t(hosted ? 'dash.editable' : 'dash.fixed')}</span>
          <span className="num">{hosted ? t('dash.scans', { n: code.scanCount }) : t('dash.noScans')}</span>
        </p>
      </div>
      {hosted ? <ActiveSwitch name={code.name} active={code.isActive} {...toggle} /> : null}
      <div className="code-actions">
        <Link to={`/app/codes/${code.id}`} className="btn btn-sm" aria-label={t('dash.editName', { name: code.name })}>
          {t('dash.edit')}
        </Link>
        <Link to={`/app/codes/${code.id}#download`} className="btn btn-sm" aria-label={t('dash.downloadName', { name: code.name })}>
          {t('dash.download')}
        </Link>
        <button type="button" className="btn btn-sm btn-quiet" onClick={confirmRemove} disabled={remove.isPending}>
          {t('dash.delete')}
        </button>
      </div>
    </li>
  )
}
