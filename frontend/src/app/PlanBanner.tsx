import { useI18n } from '../i18n/i18n'
import { useAuth } from '../lib/auth'
import { useAppConfig } from '../lib/codes'

const DAY = 86_400_000

/** The owner's upgrade contact as a link. Anything that is not https, mailto or an email address gets none. */
export function contactHref(contact: string | null | undefined): string | null {
  const value = contact?.trim() ?? ''
  if (/^(https:\/\/|mailto:)\S+$/i.test(value)) return value
  return /^[^\s@:/]+@[^\s@:/]+\.[^\s@:/]+$/.test(value) ? `mailto:${value}` : null
}

export function PlanBanner() {
  const { t } = useI18n()
  const { user } = useAuth()
  const config = useAppConfig()

  if (user?.plan === 'expired') {
    const href = contactHref(config.data?.upgradeContact)
    return (
      <div className="band">
        <div className="wrap band-row">
          <p>{t('banner.expired')}</p>
          {href ? (
            <a className="btn band-btn" href={href} target="_blank" rel="noopener noreferrer">
              {t('banner.upgrade')}
            </a>
          ) : null}
        </div>
      </div>
    )
  }

  // No end date yet means the trial has not started (email not confirmed): the verify banner covers that.
  if (user?.plan !== 'trial' || !user.trialEndsAt) return null
  const days = Math.max(0, Math.ceil((Date.parse(user.trialEndsAt) - Date.now()) / DAY))
  return (
    <div className="wrap trial-line">
      <p className="muted">{t('banner.trial', { days })}</p>
    </div>
  )
}
