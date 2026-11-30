import { useI18n } from '../i18n/i18n'
import { scannability } from '../qr/contrast'
import type { DesignState } from '../qr/design'

/** One line under a preview: nothing typed yet, easy to scan, or why a phone may struggle. */
export function ScanStatus({ data, design, empty }: { data: string; design: DesignState; empty?: string }) {
  const { t } = useI18n()
  const scan = scannability(design)
  const text = !data
    ? (empty ?? t('panel.empty'))
    : !scan.ok
      ? scan.reasons.includes('inverted')
        ? t('scan.inverted')
        : t('scan.lowContrast', { ratio: scan.ratio })
      : t('scan.ok', { ratio: scan.ratio })

  return (
    <p className="status gen-status" data-tone={!data ? undefined : scan.ok ? 'ok' : 'warn'} aria-live="polite">
      <span>{text}</span>
    </p>
  )
}
