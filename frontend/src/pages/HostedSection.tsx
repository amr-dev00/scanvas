import { Link } from 'react-router'
import { useI18n } from '../i18n/i18n'
import type { MessageKey } from '../i18n/i18n'
import { ArrowIcon } from '../components/Marks'

const KINDS: { title: MessageKey; body: MessageKey }[] = [
  { title: 'hosted.payment', body: 'hosted.paymentBody' },
  { title: 'hosted.card', body: 'hosted.cardBody' },
  { title: 'hosted.portfolio', body: 'hosted.portfolioBody' },
  { title: 'hosted.pdf', body: 'hosted.pdfBody' },
  { title: 'hosted.app', body: 'hosted.appBody' },
  { title: 'hosted.website', body: 'hosted.websiteBody' },
]

/** An illustration of a hosted payment page. Placeholder content only, labelled as a sample. */
function SamplePaymentPage() {
  const { t } = useI18n()
  return (
    <figure className="sample">
      <p className="sample-tag">{t('sample.label')}</p>
      <div className="phone" inert aria-hidden="true">
        <div className="hp-head">
          <span className="hp-logo">
            {[1, 1, 1, 1, 0, 0, 1, 0, 1].map((on, i) => (on ? <i key={i} /> : <span key={i} />))}
          </span>
          <p className="hp-shop">{t('sample.shop')}</p>
        </div>
        <div className="hp-body">
          <p className="hp-label">{t('sample.payWith')}</p>
          <div className="hp-row">
            <div>
              <p className="hp-name">{t('sample.instapay')}</p>
              <p className="hp-value" dir="ltr">
                name@instapay
              </p>
            </div>
            <span className="hp-btn">{t('sample.copy')}</span>
          </div>
          <div className="hp-row">
            <div>
              <p className="hp-name">{t('sample.wallet')}</p>
              <p className="hp-value num" dir="ltr">
                010 •••• ••••
              </p>
            </div>
            <span className="hp-btn">{t('sample.copy')}</span>
          </div>
          <p className="hp-label">{t('sample.branches')}</p>
          <div className="hp-row">
            <p className="hp-name">{t('sample.branch1')}</p>
            <span className="hp-btn hp-btn-quiet">{t('sample.map')}</span>
          </div>
          <div className="hp-row">
            <p className="hp-name">{t('sample.branch2')}</p>
            <span className="hp-btn hp-btn-quiet">{t('sample.map')}</span>
          </div>
        </div>
      </div>
      <figcaption className="field-hint sample-caption">{t('sample.caption')}</figcaption>
    </figure>
  )
}

export function HostedSection() {
  const { t } = useI18n()
  return (
    <section className="hosted" aria-labelledby="hosted-title">
      <div className="wrap hosted-grid">
        <div className="hosted-copy">
          <h2 id="hosted-title" className="h2">
            {t('hosted.title')}
          </h2>
          <p className="lede">{t('hosted.lede')}</p>
          <dl className="kinds">
            {KINDS.map((k) => (
              <div key={k.title} className="kind">
                <dt className="h3">{t(k.title)}</dt>
                <dd className="muted">{t(k.body)}</dd>
              </div>
            ))}
          </dl>
          <Link to="/signup" className="btn btn-lg">
            {t('hosted.cta')}
            <ArrowIcon />
          </Link>
        </div>
        <SamplePaymentPage />
      </div>
    </section>
  )
}
