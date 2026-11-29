import { Link, Navigate } from 'react-router'
import { useI18n } from '../i18n/i18n'
import { useAuth } from '../lib/auth'
import { peekHandoff } from '../lib/handoff'

/** Plan 4 replaces this with the dashboard. */
export default function AppPlaceholder() {
  const { t } = useI18n()
  const { user, loading } = useAuth()
  if (loading) return <p className="wrap page-pad muted">{t('common.loading')}</p>
  if (!user) return <Navigate to="/login" replace />
  const handoff = peekHandoff()
  return (
    <section className="wrap page-pad narrow">
      <h1 className="h2">{t('appPh.title')}</h1>
      <p className="lede" style={{ marginTop: 14 }}>
        {t('appPh.body')}
      </p>
      {handoff ? (
        <p className="status" data-tone="ok" style={{ marginTop: 22 }}>
          <span>
            {t('edit.saved')} <bdi className="num">{handoff.content.url}</bdi>
          </span>
        </p>
      ) : null}
      <Link to="/" className="btn" style={{ marginTop: 28 }}>
        {t('auth.backHome')}
      </Link>
    </section>
  )
}
