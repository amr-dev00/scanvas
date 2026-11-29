import { useI18n } from '../i18n/i18n'
import type { Locale } from '../i18n/i18n'

const OPTIONS: { locale: Locale; key: 'lang.en' | 'lang.ar' }[] = [
  { locale: 'en', key: 'lang.en' },
  { locale: 'ar', key: 'lang.ar' },
]

/** Two buttons, the active one drawn as a filled cell. Each label is in its own language. */
export function LangSwitch() {
  const { locale, t, setLocale } = useI18n()
  return (
    <div role="group" aria-label={t('nav.language')} className="lang-switch">
      {OPTIONS.map((o) => (
        <button
          key={o.locale}
          type="button"
          lang={o.locale}
          aria-pressed={locale === o.locale}
          onClick={() => locale !== o.locale && setLocale(o.locale)}
        >
          {t(o.key)}
        </button>
      ))}
    </div>
  )
}
