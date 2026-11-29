import { useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { useI18n } from '../i18n/i18n'
import { useAuth } from '../lib/auth'
import { saveHandoff } from '../lib/handoff'
import type { DesignState } from '../qr/design'
import type { WebsiteContent } from '../qr/types'

/**
 * Website only. Signed out: keep what was typed and go to sign-up. Signed in: hosted codes arrive with the
 * dashboard (Plan 4), so say so plainly.
 */
export function EditableSwitch({ content, design }: { content: WebsiteContent; design: DesignState }) {
  const { t } = useI18n()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [on, setOn] = useState(false)
  const id = useId()

  function toggle(next: boolean) {
    if (next && !user) {
      saveHandoff({ type: 'website', content, design })
      navigate('/signup?next=hosted')
      return
    }
    setOn(next)
  }

  return (
    <div className="editable">
      <div className="switch-row">
        <input id={id} type="checkbox" role="switch" className="switch" checked={on} onChange={(e) => toggle(e.target.checked)} aria-describedby={`${id}-x`} />
        <label htmlFor={id} className="field-label">
          {t('edit.switch')}
        </label>
      </div>
      <p id={`${id}-x`} className="field-hint">
        {t('edit.explain')}
      </p>
      {on ? (
        <p className="status" data-tone="ok" role="status">
          {t('edit.soon')}
        </p>
      ) : null}
    </div>
  )
}
