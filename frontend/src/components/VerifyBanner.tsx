import { useState } from 'react'
import { useI18n } from '../i18n/i18n'
import { useAuth } from '../lib/auth'
import { api, ApiError } from '../lib/api'
import { useToast } from '../lib/toast'
import { errorMessage } from '../lib/errors'

/** Shown to signed-in people who have not confirmed their email yet. */
export function VerifyBanner() {
  const { t, has } = useI18n()
  const { user } = useAuth()
  const toast = useToast()
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')

  if (!user || user.emailVerified) return null

  async function resend() {
    setState('sending')
    try {
      await api('/auth/resend-verification', { method: 'POST' })
      setState('sent')
    } catch (err) {
      setState('idle')
      toast.show(errorMessage(err instanceof ApiError ? err : null, t, has), 'error')
    }
  }

  return (
    <div className="band" role="region" aria-label={t('banner.resend')}>
      <div className="wrap band-row">
        <p>{t('banner.verify', { email: user.email })}</p>
        {state === 'sent' ? (
          <p role="status" className="band-done">
            {t('banner.sent')}
          </p>
        ) : (
          <button type="button" className="btn band-btn" onClick={resend} disabled={state === 'sending'}>
            {state === 'sending' ? t('auth.working') : t('banner.resend')}
          </button>
        )}
      </div>
    </div>
  )
}
