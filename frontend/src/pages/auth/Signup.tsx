import { Link, useNavigate } from 'react-router'
import { TextField } from '../../components/Field'
import { useI18n } from '../../i18n/i18n'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import type { PublicUser } from '../../lib/auth'
import { peekHandoff } from '../../lib/handoff'
import { AuthLayout } from './AuthLayout'
import { useAuthForm } from './useAuthForm'

export default function Signup() {
  const { t, locale } = useI18n()
  const { setUser } = useAuth()
  const navigate = useNavigate()
  const handoff = peekHandoff()

  const { fields, pending, onSubmit } = useAuthForm(async (v) => {
    const res = await api<{ user: PublicUser }>('/auth/signup', {
      method: 'POST',
      body: { name: v.name, email: v.email, password: v.password, locale },
    })
    setUser(res.user)
    navigate('/app')
  })

  return (
    <AuthLayout
      title={t('auth.signupTitle')}
      lede={t('auth.signupLede')}
      footer={
        <p>
          {t('auth.haveAccount')} <Link to="/login">{t('auth.toLogin')}</Link>
        </p>
      }
    >
      {handoff ? (
        <p className="status" data-tone="ok">
          <span>{t('edit.saved')}</span>
        </p>
      ) : null}
      <form className="form-stack" noValidate onSubmit={onSubmit}>
        <TextField label={t('auth.name')} name="name" autoComplete="name" required error={fields.name} />
        <TextField label={t('auth.email')} name="email" type="email" dir="ltr" autoComplete="email" required error={fields.email} />
        <TextField
          label={t('auth.password')}
          name="password"
          type="password"
          dir="ltr"
          autoComplete="new-password"
          required
          hint={t('auth.passwordHint')}
          error={fields.password}
        />
        <button type="submit" className="btn btn-primary btn-lg" aria-disabled={pending}>
          {pending ? t('auth.working') : t('auth.signupSubmit')}
        </button>
      </form>
    </AuthLayout>
  )
}
