import { useId, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { useI18n } from '../i18n/i18n'
import { api, ApiError } from '../lib/api'
import { keys } from '../lib/codes'
import type { Code } from '../lib/codes'
import { saveProblem } from '../lib/errors'
import { peekHandoff, takeHandoff } from '../lib/handoff'
import type { Handoff } from '../lib/handoff'
import { parseDesign, prepareStyle } from '../lib/style'
import { useToast } from '../lib/toast'
import { useHostedBlock } from '../lib/useHostedBlock'
import { normaliseUrl } from '../qr/encode'

function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return ''
  }
}

/** The link someone styled on the home page, waiting to become an editable code. */
export function HandoffCard({ handoff, onDone }: { handoff: Handoff; onDone: () => void }) {
  const { t, has } = useI18n()
  const toast = useToast()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const blocked = useHostedBlock()
  const reasonId = useId()
  // State alone is too late to stop the second click of a double click.
  const creating = useRef(false)
  const [pending, setPending] = useState(false)

  async function create() {
    if (creating.current) return
    if (peekHandoff()?.content.url !== handoff.content.url) {
      onDone()
      return
    }
    creating.current = true
    setPending(true)
    try {
      const url = normaliseUrl(handoff.content.url)
      const style = await prepareStyle(parseDesign(handoff.design))
      const { code } = await api<{ code: Code }>('/codes', {
        method: 'POST',
        body: {
          type: 'website_dynamic',
          name: hostOf(url).slice(0, 120) || t('type.website_dynamic'),
          page: { data: { url } },
          style,
        },
      })
      // Only now: until the server has it, this is the only copy.
      takeHandoff()
      qc.setQueryData(keys.code(code.id), code)
      void qc.invalidateQueries({ queryKey: keys.codes, exact: true })
      navigate(`/app/codes/${code.id}`)
    } catch (err) {
      toast.show(saveProblem(err instanceof ApiError ? err : null, t, has), 'error')
      creating.current = false
      setPending(false)
    }
  }

  return (
    <div className="handoff-card">
      <p>
        {t('handoff.title')} <bdi dir="ltr" className="num">{handoff.content.url}</bdi>
      </p>
      {blocked ? (
        <p id={reasonId} className="status" data-tone="warn">
          <span>{t(blocked)}</span>
        </p>
      ) : null}
      <div className="app-head-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={Boolean(blocked) || pending}
          aria-describedby={blocked ? reasonId : undefined}
          onClick={create}
        >
          {t('handoff.create')}
        </button>
        <button
          type="button"
          className="btn btn-quiet"
          disabled={pending}
          onClick={() => {
            takeHandoff()
            onDone()
          }}
        >
          {t('handoff.discard')}
        </button>
      </div>
    </div>
  )
}
