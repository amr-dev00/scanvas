import { useId, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useI18n } from '../../i18n/i18n'
import { ApiError } from '../../lib/api'
import { keys } from '../../lib/codes'
import { errorMessage } from '../../lib/errors'
import { checkFile, uploadFile } from '../../lib/uploads'

interface Props {
  label: string
  accept: 'pdf' | 'image'
  value: string | undefined
  error?: string
  required?: boolean
  onChange: (id: string | undefined) => void
  /** Reports an upload starting (1) and ending (-1), so nothing is saved halfway through one. */
  onBusy?: (delta: 1 | -1) => void
}

const ACCEPT = { pdf: 'application/pdf', image: 'image/png,image/jpeg,image/webp' }

export function UploadField({ label, accept, value, error, required, onChange, onBusy }: Props) {
  const { t, has } = useI18n()
  const qc = useQueryClient()
  const id = useId()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  // The upload finishes later: it must use the newest onChange, or it would undo what was typed meanwhile.
  const latest = useRef(onChange)
  latest.current = onChange

  async function choose(file: File | undefined) {
    if (!file || busy) return
    setProblem(null)
    const wrong = checkFile(file, accept)
    if (wrong) {
      setProblem(
        wrong === 'size'
          ? t('upload.tooBig', { max: accept === 'pdf' ? 10 : 3 })
          : t(accept === 'pdf' ? 'upload.badType' : 'upload.badImage'),
      )
      return
    }
    setBusy(true)
    onBusy?.(1)
    try {
      const upload = await uploadFile(accept, file)
      latest.current(upload.id)
      void qc.invalidateQueries({ queryKey: keys.uploads })
    } catch (err) {
      setProblem(errorMessage(err instanceof ApiError ? err : null, t, has))
    } finally {
      setBusy(false)
      onBusy?.(-1)
    }
  }

  const shown = problem ?? error
  const url = value ? `/s-assets/u/${value}` : ''

  return (
    <div className="field upload-field">
      <p className="field-label">
        <span id={`${id}-label`}>{label}</span>
        {required ? <span className="muted"> · {t('pb.required')}</span> : null}
      </p>
      <div className="logo-row">
        {value && accept === 'image' ? <img src={url} alt="" className="logo-thumb" /> : null}
        {value && accept === 'pdf' ? (
          <a href={url} target="_blank" rel="noopener noreferrer">
            {t('upload.open')}
          </a>
        ) : null}
        <input
          id={id}
          type="file"
          className="sr-only file-input"
          accept={ACCEPT[accept]}
          aria-labelledby={`${id}-label`}
          aria-required={required}
          aria-invalid={shown ? true : undefined}
          aria-describedby={shown ? `${id}-err` : undefined}
          aria-disabled={busy || undefined}
          onChange={(e) => {
            void choose(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <label htmlFor={id} className="btn">
          {busy ? t('upload.working') : value ? t('upload.replace') : t('upload.choose')}
        </label>
        {value ? (
          <button
            type="button"
            className="btn btn-quiet"
            aria-label={t('upload.removeNamed', { what: label })}
            onClick={() => onChange(undefined)}
          >
            {t('upload.remove')}
          </button>
        ) : null}
      </div>
      {shown ? (
        <p id={`${id}-err`} className="field-error" role="alert">
          {shown}
        </p>
      ) : null}
    </div>
  )
}
