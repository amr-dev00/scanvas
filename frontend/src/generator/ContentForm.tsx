import { useId } from 'react'
import { TextAreaField, TextField } from '../components/Field'
import { useI18n } from '../i18n/i18n'
import { locationProblem } from '../qr/encode'
import { TEXT_MAX } from '../qr/types'
import type { AnyContent, ContentByType, QrType, WifiSecurity } from '../qr/types'

interface Props<T extends QrType> {
  type: T
  value: ContentByType[T]
  onChange: (value: ContentByType[T]) => void
  /** Messages from the server, keyed by the API's field names. */
  errors?: Record<string, string>
}

/** The API field names this form can put a message next to, for the fields currently on screen. */
export function shownContentErrors(type: QrType, value: AnyContent): string[] {
  switch (type) {
    case 'website':
      return ['url']
    case 'text':
      return ['text']
    case 'wifi':
      return (value as ContentByType['wifi']).security === 'nopass' ? ['ssid'] : ['ssid', 'password']
    case 'email':
      return ['to', 'subject', 'body']
    case 'sms':
    case 'whatsapp':
      return ['phone', 'message']
    case 'location':
      return (value as ContentByType['location']).mode === 'link' ? ['mapsUrl'] : ['lat', 'lng']
    default:
      return []
  }
}

/** One form per static type. Values stay raw; encode() turns them into the QR payload. */
export function ContentForm<T extends QrType>({ type, value, onChange, errors = {} }: Props<T>) {
  const { t } = useI18n()
  const secId = useId()
  const set = (patch: object) => onChange({ ...value, ...patch } as ContentByType[T])

  switch (type) {
    case 'website': {
      const v = value as ContentByType['website']
      return (
        <TextField
          xl
          label={t('f.url')}
          dir="ltr"
          inputMode="url"
          autoComplete="url"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={t('f.urlPlaceholder')}
          value={v.url}
          error={errors.url}
          onChange={(e) => set({ url: e.target.value })}
        />
      )
    }
    case 'text': {
      const v = value as ContentByType['text']
      return (
        <TextAreaField
          label={t('f.text')}
          maxLength={TEXT_MAX}
          rows={4}
          placeholder={t('f.textPlaceholder')}
          value={v.text}
          error={errors.text}
          hint={<span className="num">{t('f.count', { n: v.text.length, max: TEXT_MAX })}</span>}
          onChange={(e) => set({ text: e.target.value.slice(0, TEXT_MAX) })}
        />
      )
    }
    case 'wifi': {
      const v = value as ContentByType['wifi']
      return (
        <div className="form-stack">
          <TextField
            xl
            label={t('f.ssid')}
            autoComplete="off"
            spellCheck={false}
            value={v.ssid}
            error={errors.ssid}
            onChange={(e) => set({ ssid: e.target.value })}
          />
          <div className="field">
            <label className="field-label" htmlFor={secId}>
              {t('f.security')}
            </label>
            <select
              id={secId}
              className="input"
              value={v.security}
              onChange={(e) => set({ security: e.target.value as WifiSecurity })}
            >
              <option value="WPA">{t('sec.WPA')}</option>
              <option value="WEP">{t('sec.WEP')}</option>
              <option value="nopass">{t('sec.nopass')}</option>
            </select>
          </div>
          {v.security !== 'nopass' ? (
            <TextField
              label={t('f.password')}
              autoComplete="off"
              spellCheck={false}
              dir="ltr"
              value={v.password}
              error={errors.password}
              onChange={(e) => set({ password: e.target.value })}
            />
          ) : null}
          <label className="check-row">
            <input
              type="checkbox"
              className="check"
              checked={v.hidden}
              onChange={(e) => set({ hidden: e.target.checked })}
            />
            <span>{t('f.hidden')}</span>
          </label>
        </div>
      )
    }
    case 'email': {
      const v = value as ContentByType['email']
      return (
        <div className="form-stack">
          <TextField
            xl
            label={t('f.to')}
            type="email"
            dir="ltr"
            inputMode="email"
            autoComplete="email"
            value={v.to}
            error={errors.to}
            onChange={(e) => set({ to: e.target.value })}
          />
          <TextField label={t('f.subject')} value={v.subject} error={errors.subject} onChange={(e) => set({ subject: e.target.value })} />
          <TextAreaField label={t('f.body')} rows={3} value={v.body} error={errors.body} onChange={(e) => set({ body: e.target.value })} />
        </div>
      )
    }
    case 'sms':
    case 'whatsapp': {
      const v = value as ContentByType['sms']
      return (
        <div className="form-stack">
          <TextField
            xl
            label={t('f.phone')}
            type="tel"
            dir="ltr"
            inputMode="tel"
            autoComplete="tel"
            hint={t('f.phoneHint')}
            value={v.phone}
            error={errors.phone}
            onChange={(e) => set({ phone: e.target.value })}
          />
          <TextAreaField label={t('f.message')} rows={3} value={v.message} error={errors.message} onChange={(e) => set({ message: e.target.value })} />
        </div>
      )
    }
    case 'location': {
      const v = value as ContentByType['location']
      const problem = locationProblem(v)
      return (
        <div className="form-stack">
          <div className="field">
            <p className="field-label" id={`${secId}-mode`}>
              {t('f.locMode')}
            </p>
            <div className="tiles" role="radiogroup" aria-labelledby={`${secId}-mode`}>
              {(['coords', 'link'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  className="tile tile-sm"
                  aria-checked={v.mode === mode}
                  onClick={() => set({ mode })}
                >
                  {t(mode === 'coords' ? 'f.locCoords' : 'f.locLink')}
                </button>
              ))}
            </div>
          </div>
          {v.mode === 'coords' ? (
            <div className="form-row">
              <TextField
                label={t('f.lat')}
                dir="ltr"
                inputMode="decimal"
                placeholder="30.0444"
                value={v.lat}
                error={errors.lat}
                aria-invalid={problem || errors.lat ? true : undefined}
                onChange={(e) => set({ lat: e.target.value })}
              />
              <TextField
                label={t('f.lng')}
                dir="ltr"
                inputMode="decimal"
                placeholder="31.2357"
                value={v.lng}
                error={errors.lng}
                aria-invalid={problem || errors.lng ? true : undefined}
                onChange={(e) => set({ lng: e.target.value })}
              />
            </div>
          ) : (
            <TextField
              xl
              label={t('f.mapsLink')}
              dir="ltr"
              inputMode="url"
              placeholder={t('f.mapsPlaceholder')}
              value={v.link}
              error={errors.mapsUrl}
              onChange={(e) => set({ link: e.target.value })}
            />
          )}
          {problem ? (
            <p className="field-error" role="alert">
              {t(problem)}
            </p>
          ) : null}
        </div>
      )
    }
    default:
      return null
  }
}
