import { useId } from 'react'
import { useNavigate } from 'react-router'
import { useI18n } from '../i18n/i18n'
import { useAuth } from '../lib/auth'
import { saveHandoff } from '../lib/handoff'
import type { DesignState } from '../qr/design'
import type { WebsiteContent } from '../qr/types'

/** Website only: keep what was typed and carry it to the dashboard, through sign-up if needed. */
export function EditableSwitch({ content, design }: { content: WebsiteContent; design: DesignState }) {
  const { t } = useI18n()
  const { user } = useAuth()
  const navigate = useNavigate()
  const id = useId()

  function turnOn() {
    const typed = content.url.trim() !== ''
    if (typed) saveHandoff({ type: 'website', content, design, ownerId: user?.id })
    if (!user) navigate('/signup?next=hosted')
    // With nothing typed there is nothing to carry over: open an empty editable link instead.
    else navigate(typed ? '/app' : '/app/new/website_dynamic')
  }

  return (
    <div className="editable">
      <div className="switch-row">
        <input id={id} type="checkbox" role="switch" className="switch" checked={false} onChange={turnOn} aria-describedby={`${id}-x`} />
        <label htmlFor={id} className="field-label">
          {t('edit.switch')}
        </label>
      </div>
      <p id={`${id}-x`} className="field-hint">
        {t('edit.explain')}
      </p>
    </div>
  )
}
