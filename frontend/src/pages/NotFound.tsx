import { Link } from 'react-router'
import { useI18n } from '../i18n/i18n'

export default function NotFound() {
  const { t } = useI18n()
  return (
    <section className="wrap page-pad narrow">
      <h1 className="h2">{t('notFound.title')}</h1>
      <p className="lede" style={{ marginTop: 14 }}>
        {t('notFound.body')}
      </p>
      <Link to="/" className="btn" style={{ marginTop: 28 }}>
        {t('auth.backHome')}
      </Link>
    </section>
  )
}
