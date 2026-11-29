import { Link, useNavigate } from 'react-router'
import { TextField } from '../../components/Field'
import { useI18n } from '../../i18n/i18n'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import type { PublicUser } from '../../lib/auth'
import { AuthLayout } from './AuthLayout'
import { useAuthForm } from './useAuthForm'

export default function Login() {
  const { t } = useI18n()
  const { setUser } = useAuth()
  const navigate = useNavigate()

  const { fields, pending, onSubmit } = useAuthForm(async (v) => {
    const res = await api<{ user: PublicUser }>('/auth/login', { method: 'POST', body: { email: v.email, password: v.password } })
    setUser(res.user)
    navigate('/app')
  })

  return (
    <AuthLayout
      title={t('auth.loginTitle')}
      lede={t('auth.loginLede')}
      footer={
        <p>
          {t('auth.noAccount')} <Link to="/signup">{t('auth.toSignup')}</Link>
        </p>
      }
    >
      <form className="form-stack" noValidate onSubmit={onSubmit}>
        <TextField label={t('auth.email')} name="email" type="email" dir="ltr" autoComplete="email" required error={fields.email} />
        <TextField
          label={t('auth.password')}
          name="password"
          type="password"
          dir="ltr"
          autoComplete="current-password"
          required
          error={fields.password}
        />
        <button type="submit" className="btn btn-primary btn-lg" aria-disabled={pending}>
          {pending ? t('auth.working') : t('auth.loginSubmit')}
        </button>
        <Link to="/forgot" className="auth-aside">
          {t('auth.forgotLink')}
        </Link>
      </form>
    </AuthLayout>
  )
}
