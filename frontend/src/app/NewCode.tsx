import { useId } from 'react'
import { Link } from 'react-router'
import { useI18n } from '../i18n/i18n'
import type { MessageKey } from '../i18n/i18n'
import { HOSTED_TYPES } from '../lib/codes'
import type { HostedType } from '../lib/codes'
import { useHostedBlock } from '../lib/useHostedBlock'
import { QR_TYPES } from '../qr/types'

const BODY: Record<HostedType, MessageKey> = {
  payment: 'hosted.paymentBody',
  vcard: 'hosted.cardBody',
  portfolio: 'hosted.portfolioBody',
  pdf: 'hosted.pdfBody',
  app_store: 'hosted.appBody',
  website_dynamic: 'hosted.websiteBody',
}

export default function NewCode() {
  const { t } = useI18n()
  const blocked = useHostedBlock()
  const reasonId = useId()

  return (
    <section className="wrap page-pad app-page">
      <Link to="/app" className="back-link">
        {t('app.back')}
      </Link>
      <h1 className="h2">{t('new.title')}</h1>

      <div className="new-group">
        <h2 className="h3">{t('new.editable')}</h2>
        <p className="muted">{t('new.editableBody')}</p>
        {blocked ? (
          <p id={reasonId} className="status" data-tone="warn">
            <span>{t(blocked)}</span>
          </p>
        ) : null}
        <ul className="new-grid">
          {HOSTED_TYPES.map((type) => {
            const content = (
              <>
                <span className="new-name">{t(`type.${type}`)}</span>
                <span className="new-body">{t(BODY[type])}</span>
              </>
            )
            return (
              <li key={type}>
                {blocked ? (
                  <button type="button" className="new-tile" disabled aria-describedby={reasonId}>
                    {content}
                  </button>
                ) : (
                  <Link to={`/app/new/${type}`} className="new-tile">
                    {content}
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      </div>

      <div className="new-group">
        <h2 className="h3">{t('new.fixed')}</h2>
        <p className="muted">{t('new.fixedBody')}</p>
        <ul className="new-grid new-grid-small">
          {QR_TYPES.map((type) => (
            <li key={type}>
              <Link to={`/app/new/${type}`} className="new-tile">
                <span className="new-name">{t(`type.${type}`)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
