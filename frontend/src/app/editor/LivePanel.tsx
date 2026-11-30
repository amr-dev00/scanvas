import { useI18n } from '../../i18n/i18n'
import type { Code } from '../../lib/codes'
import { useToast } from '../../lib/toast'
import { useToggleCode } from '../../lib/useToggleCode'
import { ActiveSwitch } from '../ActiveSwitch'
import { StatsPanel } from './StatsPanel'

/** What a saved editable code is doing right now: its address, whether it is on, and its scans. */
export function LivePanel({ code }: { code: Code }) {
  const { t } = useI18n()
  const toast = useToast()
  const toggle = useToggleCode(code)
  const url = code.url ?? ''

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      toast.show(t('live.copied'))
    } catch {
      toast.show(t('live.copyFailed'), 'error')
    }
  }

  return (
    <section className="live-panel" aria-label={t('live.title')}>
      <div className="live-link">
        <bdi dir="ltr" className="num">
          {url}
        </bdi>
        <a className="btn btn-sm" href={url} target="_blank" rel="noopener noreferrer">
          {t('live.open')}
        </a>
        <button type="button" className="btn btn-sm" onClick={copy}>
          {t('live.copy')}
        </button>
      </div>
      <ActiveSwitch name={code.name} active={code.isActive} {...toggle} />
      <StatsPanel id={code.id} />
    </section>
  )
}
