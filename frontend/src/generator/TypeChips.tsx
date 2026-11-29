import { useI18n } from '../i18n/i18n'
import { QR_TYPES } from '../qr/types'
import type { QrType } from '../qr/types'

export function TypeChips({ value, onChange }: { value: QrType; onChange: (t: QrType) => void }) {
  const { t } = useI18n()
  return (
    <div className="type-chips">
      <p className="field-label" id="type-chips-label">
        {t('gen.typesLabel')}
      </p>
      <div className="tiles" role="group" aria-labelledby="type-chips-label">
        {QR_TYPES.map((type) => (
          <button key={type} type="button" className="tile" aria-pressed={value === type} onClick={() => onChange(type)}>
            {t(`type.${type}`)}
          </button>
        ))}
      </div>
    </div>
  )
}
