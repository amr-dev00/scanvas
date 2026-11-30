import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { useI18n } from '../i18n/i18n'
import { api, ApiError } from '../lib/api'
import { keys } from '../lib/codes'
import type { Code } from '../lib/codes'
import { toApiContent } from '../lib/content'
import { saveProblem } from '../lib/errors'
import { prepareStyle } from '../lib/style'
import { useToast } from '../lib/toast'
import type { DesignState } from '../qr/design'
import type { AnyContent, QrType } from '../qr/types'

/** Signed in: keep the code made on the home page in "My codes". */
export function SaveCode({ type, content, design, ready }: { type: QrType; content: AnyContent; design: DesignState; ready: boolean }) {
  const { t, has } = useI18n()
  const toast = useToast()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const saving = useRef(false)
  const [pending, setPending] = useState(false)

  async function save() {
    if (saving.current) return
    saving.current = true
    setPending(true)
    try {
      const style = await prepareStyle(design)
      const { code } = await api<{ code: Code }>('/codes', {
        method: 'POST',
        body: { type, name: t(`type.${type}`), content: toApiContent(type, content), style },
      })
      qc.setQueryData(keys.code(code.id), code)
      void qc.invalidateQueries({ queryKey: keys.codes, exact: true })
      navigate(`/app/codes/${code.id}`)
    } catch (err) {
      toast.show(saveProblem(err instanceof ApiError ? err : null, t, has), 'error')
      saving.current = false
      setPending(false)
    }
  }

  return (
    <button type="button" className="btn save-code" disabled={!ready || pending} onClick={save}>
      {pending ? t('auth.working') : t('gen.save')}
    </button>
  )
}
