import { useState } from 'react'
import { Link } from 'react-router'
import { TextField } from '../../components/Field'
import { useI18n } from '../../i18n/i18n'
import { api } from '../../lib/api'
import { AuthLayout } from './AuthLayout'
import { useAuthForm } from './useAuthForm'

export default function Forgot() {
  const { t } = useI18n()
  const [sentTo, setSentTo] = useState<string | null>(null)

  const { fields, pending, onSubmit } = useAuthForm(async (v) => {
    await api('/auth/forgot-password', { method: 'POST', body: { email: v.email } })
    setSentTo(v.email.trim())
  })

  return (
    <AuthLayout
      title={t('auth.forgotTitle')}
      lede={sentTo ? undefined : t('auth.forgotLede')}
      footer={
        <p>
          <Link to="/login">{t('auth.toLogin')}</Link>
        </p>
      }
    >
      {sentTo ? (
        <p className="status" data-tone="ok" role="status">
          <span>{t('auth.forgotSent', { email: sentTo })}</span>
        </p>
      ) : (
        <form className="form-stack" noValidate onSubmit={onSubmit}>
          <TextField label={t('auth.email')} name="email" type="email" dir="ltr" autoComplete="email" required error={fields.email} />
          <button type="submit" className="btn btn-primary btn-lg" aria-disabled={pending}>
            {pending ? t('auth.working') : t('auth.forgotSubmit')}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
