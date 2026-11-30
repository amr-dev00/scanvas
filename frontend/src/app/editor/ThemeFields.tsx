import { useId } from 'react'
import { useI18n } from '../../i18n/i18n'
import type { Theme } from '../../lib/codes'

export function ThemeFields({ theme, onChange }: { theme: Theme; onChange: (next: Theme) => void }) {
  const { t } = useI18n()
  const id = useId()
  return (
    <fieldset className="pb-list theme-fields">
      <legend className="field-label">{t('theme.title')}</legend>
      <div className="colour-row">
        <label className="check-row" htmlFor={`${id}-accent`}>
          <input
            id={`${id}-accent`}
            type="color"
            className="swatch"
            value={theme.accent}
            onChange={(e) => onChange({ ...theme, accent: e.target.value })}
          />
          <span>{t('theme.accent')}</span>
        </label>
        {(['light', 'dark'] as const).map((mode) => (
          <label key={mode} className="check-row theme-mode">
            <input
              type="radio"
              name={`${id}-mode`}
              className="check"
              checked={theme.mode === mode}
              onChange={() => onChange({ ...theme, mode })}
            />
            <span>{t(`theme.${mode}`)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
