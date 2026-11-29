import { Link } from 'react-router'
import { useI18n } from '../i18n/i18n'
import type { MessageKey } from '../i18n/i18n'

const PLANS: { title: MessageKey; body: MessageKey }[] = [
  { title: 'plans.free', body: 'plans.freeBody' },
  { title: 'plans.trial', body: 'plans.trialBody' },
  { title: 'plans.after', body: 'plans.afterBody' },
]

export function PlansSection() {
  const { t } = useI18n()
  return (
    <section className="plans" aria-labelledby="plans-title">
      <div className="wrap">
        <h2 id="plans-title" className="h2">
          {t('plans.title')}
        </h2>
        <div className="plans-row">
          {PLANS.map((p) => (
            <div key={p.title} className="plan">
              <h3 className="h3">{t(p.title)}</h3>
              <p className="muted">{t(p.body)}</p>
            </div>
          ))}
        </div>
        <Link to="/signup" className="btn btn-primary btn-lg">
          {t('plans.cta')}
        </Link>
      </div>
    </section>
  )
}
