import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { TextField } from '../../components/Field'
import { useI18n } from '../../i18n/i18n'
import { api } from '../../lib/api'
import { AuthLayout } from './AuthLayout'
import { useAuthForm } from './useAuthForm'

export default function Reset() {
  const { t } = useI18n()
  const [params] = useSearchParams()
  const token = params.get('token')
  const [done, setDone] = useState(false)

  const { fields, pending, onSubmit } = useAuthForm(async (v) => {
    await api('/auth/reset-password', { method: 'POST', body: { token, password: v.password } })
    setDone(true)
  })

  if (!token) {
    return (
      <AuthLayout title={t('auth.resetTitle')}>
        <p className="status" data-tone="warn">
          <span>{t('auth.linkMissing')}</span>
        </p>
        <Link to="/forgot" className="btn btn-primary btn-lg">
          {t('auth.forgotSubmit')}
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title={t('auth.resetTitle')}>
      {done ? (
        <>
          <p className="status" data-tone="ok" role="status">
            <span>{t('auth.resetDone')}</span>
          </p>
          <Link to="/login" className="btn btn-primary btn-lg">
            {t('auth.toLogin')}
          </Link>
        </>
      ) : (
        <form className="form-stack" noValidate onSubmit={onSubmit}>
          {fields.token ? (
            <p className="field-error" role="alert">
              {fields.token}
            </p>
          ) : null}
          <TextField
            label={t('auth.newPassword')}
            name="password"
            type="password"
            dir="ltr"
            autoComplete="new-password"
            required
            hint={t('auth.passwordHint')}
            error={fields.password}
          />
          <button type="submit" className="btn btn-primary btn-lg" aria-disabled={pending}>
            {pending ? t('auth.working') : t('auth.resetSubmit')}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
