import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useI18n } from '../i18n/i18n'
import { useAuth } from '../lib/auth'
import { useAppConfig, useCodes } from '../lib/codes'
import { claimHandoff } from '../lib/handoff'
import { CodeRow } from './CodeRow'
import { HandoffCard } from './HandoffCard'

export default function Dashboard() {
  const { t } = useI18n()
  const { user } = useAuth()
  const codes = useCodes()
  const config = useAppConfig()
  const [params, setParams] = useSearchParams()
  const [handoff, setHandoff] = useState(() => (user ? claimHandoff(user.id) : null))

  const all = codes.data ?? []
  const types = [...new Set(all.map((c) => c.type))]
  const wanted = params.get('type')
  const filter = types.find((type) => type === wanted) ?? ''
  const shown = filter ? all.filter((c) => c.type === filter) : all

  return (
    <section className="wrap page-pad app-page">
      <div className="app-head">
        <h1 className="h2">{t('dash.title')}</h1>
        <div className="app-head-actions">
          <Link to="/app/settings" className="btn">
            {t('nav.settings')}
          </Link>
          <Link to="/app/new" className="btn btn-primary">
            {t('dash.new')}
          </Link>
        </div>
      </div>

      {handoff ? <HandoffCard handoff={handoff} onDone={() => setHandoff(null)} /> : null}

      {user?.plan === 'trial' && codes.data && config.data ? (
        <p className="muted num">
          {t('dash.quota', { used: all.filter((c) => c.kind === 'hosted').length, max: config.data.trialHostedQuota })}
        </p>
      ) : null}

      {codes.isPending ? (
        <p className="muted">{t('common.loading')}</p>
      ) : codes.isError ? (
        <div className="app-empty">
          <p role="alert">{t('errors.generic')}</p>
          <button type="button" className="btn" onClick={() => codes.refetch()}>
            {t('common.retry')}
          </button>
        </div>
      ) : all.length === 0 ? (
        <div className="app-empty">
          <p>{t('dash.empty')}</p>
          <div className="app-head-actions">
            <Link to="/app/new" className="btn">
              {t('dash.emptyNew')}
            </Link>
            <Link to="/" className="btn btn-quiet">
              {t('auth.backHome')}
            </Link>
          </div>
        </div>
      ) : (
        <>
          <label className="field filter-field">
            <span className="field-label">{t('dash.filter')}</span>
            <select
              className="input"
              value={filter}
              onChange={(e) => setParams(e.target.value ? { type: e.target.value } : {}, { replace: true })}
            >
              <option value="">{t('dash.allTypes')}</option>
              {types.map((type) => (
                <option key={type} value={type}>
                  {t(`type.${type}`)}
                </option>
              ))}
            </select>
          </label>
          <ul className="code-list">
            {shown.map((code) => (
              <CodeRow key={code.id} code={code} />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
