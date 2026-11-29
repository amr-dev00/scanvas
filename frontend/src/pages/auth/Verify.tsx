import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useI18n } from '../../i18n/i18n'
import { api, ApiError } from '../../lib/api'
import { useQueryClient } from '@tanstack/react-query'
import { ME_KEY, useAuth } from '../../lib/auth'
import type { PublicUser } from '../../lib/auth'
import { errorMessage } from '../../lib/errors'
import { AuthLayout } from './AuthLayout'

type State = 'working' | 'ok' | 'invalid' | 'missing' | 'error'

export default function Verify() {
  const { t, has } = useI18n()
  const { user } = useAuth()
  const qc = useQueryClient()
  const [params] = useSearchParams()
  const token = params.get('token')
  const [state, setState] = useState<State>(token ? 'working' : 'missing')
  const [message, setMessage] = useState('')
  // A verification token is single use: post it once, even under StrictMode's double effects.
  const sent = useRef(false)

  useEffect(() => {
    if (!token || sent.current) return
    sent.current = true
    api<{ user: PublicUser }>('/auth/verify-email', { method: 'POST', body: { token } })
      .then(() => {
        // the session (if any) now belongs to a verified user: fetch it fresh
        void qc.invalidateQueries({ queryKey: ME_KEY })
        setState('ok')
      })
      .catch((err) => {
        const e = err instanceof ApiError ? err : null
        if (e?.code === 'INVALID_TOKEN' || e?.code === 'VALIDATION_FAILED') setState('invalid')
        else {
          setMessage(errorMessage(e, t, has))
          setState('error')
        }
      })
  }, [token, qc, t, has])

  const text =
    state === 'working'
      ? t('auth.working')
      : state === 'ok'
        ? t('auth.verifyOk')
        : state === 'invalid'
          ? t('auth.verifyInvalid')
          : state === 'missing'
            ? t('auth.linkMissing')
            : message

  return (
    <AuthLayout title={t('auth.verifyTitle')}>
      <p className="status" data-tone={state === 'ok' ? 'ok' : state === 'working' ? undefined : 'warn'} role="status">
        <span>{text}</span>
      </p>
      {state !== 'working' ? (
        <Link to={state === 'ok' ? (user ? '/app' : '/login') : '/login'} className="btn btn-primary btn-lg">
          {state === 'ok' ? t('auth.continue') : t('auth.toLogin')}
        </Link>
      ) : null}
    </AuthLayout>
  )
}
