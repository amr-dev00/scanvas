import { Link, useNavigate } from 'react-router'
import { useI18n } from '../i18n/i18n'
import { useAuth } from '../lib/auth'
import { LangSwitch } from './LangSwitch'
import { LatticeMark } from './Marks'

export function Header() {
  const { t } = useI18n()
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  return (
    <header className="site-header">
      <div className="wrap site-header-row">
        <Link to="/" className="brand" aria-label={t('app.name')}>
          <LatticeMark size={26} />
          <span lang="en">Scanvas</span>
        </Link>
        <nav aria-label={t('nav.main')} className="site-nav">
          <LangSwitch />
          {user ? (
            <>
              <Link to="/app" className="nav-link">
                {t('nav.dashboard')}
              </Link>
              <button
                type="button"
                className="btn btn-quiet nav-link"
                onClick={async () => {
                  await logout()
                  navigate('/')
                }}
              >
                {t('nav.signOut')}
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="nav-link">
                {t('nav.signIn')}
              </Link>
              <Link to="/signup" className="btn nav-signup">
                {t('nav.signUp')}
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
