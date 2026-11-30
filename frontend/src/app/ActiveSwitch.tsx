import { useI18n } from '../i18n/i18n'

export function ActiveSwitch({ name, active, pending, toggle }: {
  name: string
  active: boolean
  pending: boolean
  toggle: (next: boolean) => void
}) {
  const { t } = useI18n()
  return (
    <label className="switch-row code-switch">
      <input
        type="checkbox"
        role="switch"
        className="switch"
        checked={active}
        disabled={pending}
        aria-label={t('dash.active', { name })}
        onChange={(e) => toggle(e.target.checked)}
      />
      <span aria-hidden="true">{t(active ? 'dash.on' : 'dash.off')}</span>
    </label>
  )
}
