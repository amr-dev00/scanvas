import { useId, useState } from 'react'
import { useI18n } from '../i18n/i18n'
import { useToast } from '../lib/toast'
import type { DesignState } from '../qr/design'
import { DownloadIcon } from '../components/Marks'

const CHOICES = ['png-512', 'png-1024', 'png-2048', 'svg', 'pdf'] as const
type Choice = (typeof CHOICES)[number]

type Format = 'png' | 'svg' | 'pdf'

interface Props {
  data: string
  design: DesignState
  name: string
  /** Set while the shown code must not be downloaded; the text replaces the hint under the button. */
  disabledReason?: string
  onDownloaded?: (format: Format) => void
}

export function Downloads({ data, design, name, disabledReason, onDownloaded }: Props) {
  const { t } = useI18n()
  const toast = useToast()
  const [choice, setChoice] = useState<Choice>('png-1024')
  const [busy, setBusy] = useState(false)
  const formatId = useId()
  const hintId = useId()
  const empty = !data
  const blocked = empty || Boolean(disabledReason)

  const label = (c: Choice) => (c.startsWith('png') ? `PNG · ${t('dl.px', { n: c.slice(4) })}` : c.toUpperCase())

  async function download() {
    if (blocked || busy) return
    setBusy(true)
    try {
      const x = await import('../qr/export')
      if (choice === 'svg') await x.downloadSvg(data, design, name)
      else if (choice === 'pdf') await x.downloadPdf(data, design, name)
      else await x.downloadPng(data, design, Number(choice.slice(4)), name)
      onDownloaded?.(choice === 'svg' || choice === 'pdf' ? choice : 'png')
    } catch {
      toast.show(t('dl.failed'), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="downloads">
      <div className="downloads-row">
        <div className="field downloads-format">
          <label className="field-label" htmlFor={formatId}>
            {t('dl.format')}
          </label>
          <select id={formatId} className="input num" value={choice} onChange={(e) => setChoice(e.target.value as Choice)}>
            {CHOICES.map((c) => (
              <option key={c} value={c}>
                {label(c)}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-lg download-btn"
          aria-disabled={blocked || busy}
          aria-describedby={hintId}
          onClick={download}
        >
          <DownloadIcon />
          {busy ? t('auth.working') : t('dl.free')}
        </button>
      </div>
      <p id={hintId} className="field-hint">
        {disabledReason ?? (empty ? t('dl.needContent') : t('dl.note'))}
      </p>
    </div>
  )
}
