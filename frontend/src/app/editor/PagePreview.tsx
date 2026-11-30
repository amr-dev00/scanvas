import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useI18n } from '../../i18n/i18n'
import type { Locale } from '../../i18n/i18n'
import { api } from '../../lib/api'
import type { HostedType, Theme } from '../../lib/codes'
import { cleanData } from '../builder/clean'
import type { PageData } from '../builder/clean'
import { SCHEMAS } from '../builder/schema'

const WIDE = '(min-width: 960px)'
const DELAY = 500

function useWideScreen(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(WIDE)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    () => window.matchMedia(WIDE).matches,
  )
}

/**
 * Whether the keyboard is inside the frame, to draw the focus mark. Chrome matches no :focus style on a frame
 * and sends it no focus event; the only signal is the page's own window losing or regaining focus.
 */
function useHoldsFocus(ref: RefObject<HTMLIFrameElement | null>): boolean {
  const [held, setHeld] = useState(false)
  useEffect(() => {
    let timer = 0
    const check = () => {
      // activeElement moves just after the event.
      timer = window.setTimeout(() => setHeld(ref.current !== null && document.activeElement === ref.current), 0)
    }
    window.addEventListener('blur', check)
    window.addEventListener('focus', check)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('blur', check)
      window.removeEventListener('focus', check)
    }
  }, [ref])
  return held
}

interface Props {
  type: HostedType
  data: PageData
  theme: Theme
  hideFooter: boolean
}

/** The page as visitors will see it, drawn by the server with the real template. */
export function PagePreview(props: Props) {
  const { t } = useI18n()
  const wide = useWideScreen()
  const [open, setOpen] = useState(false)
  const bodyId = useId()

  // A redirect has no page of its own to draw.
  if (props.type === 'website_dynamic') {
    const destination = typeof props.data.url === 'string' ? props.data.url.trim() : ''
    return (
      <p className="muted preview-redirect">
        {destination ? t('preview.redirect') : t('preview.redirectEmpty')}{' '}
        {destination ? <bdi dir="ltr">{destination}</bdi> : null}
      </p>
    )
  }

  return (
    <div className="preview">
      {wide ? null : (
        <button type="button" className="btn" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((o) => !o)}>
          {open ? t('preview.hide') : t('preview.show')}
        </button>
      )}
      <div id={bodyId}>{wide || open ? <PreviewFrame {...props} /> : null}</div>
    </div>
  )
}

function PreviewFrame({ type, data, theme, hideFooter }: Props) {
  const { t, locale: appLocale } = useI18n()
  const [locale, setLocale] = useState<Locale>(appLocale)
  const wanted = JSON.stringify({ type, data: cleanData(SCHEMAS[type], data), theme, hideFooter, locale })
  const [settled, setSettled] = useState<string | null>(null)
  const [html, setHtml] = useState<string | null>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const frameFocused = useHoldsFocus(frame)

  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(wanted), DELAY)
    return () => window.clearTimeout(timer)
  }, [wanted])

  // Keyed by what was asked, so a late answer for older input cannot replace a newer one.
  const query = useQuery({
    queryKey: ['preview', settled],
    queryFn: ({ signal }) =>
      api<{ html: string }>('/pages/preview', { method: 'POST', body: JSON.parse(settled!), signal }),
    enabled: settled !== null,
    staleTime: Infinity,
    gcTime: 30_000,
    retry: false,
  })

  useEffect(() => {
    if (query.data) setHtml(query.data.html)
  }, [query.data])

  return (
    <div className="preview-body">
      <div className="lang-switch" role="group" aria-label={t('preview.language')}>
        {(['en', 'ar'] as const).map((option) => (
          <button key={option} type="button" lang={option} aria-pressed={locale === option} onClick={() => setLocale(option)}>
            {t(`lang.${option}`)}
          </button>
        ))}
      </div>
      <div className="phone preview-phone" data-focused={frameFocused || undefined}>
        {html === null ? (
          <p className="muted preview-wait">{query.isError ? t('preview.failed') : t('common.loading')}</p>
        ) : (
          // An empty sandbox: no scripts, no forms, and links go nowhere.
          <iframe ref={frame} title={t('preview.title')} sandbox="" srcDoc={html} className="preview-iframe" />
        )}
      </div>
      {html !== null && query.isError ? (
        <p className="status" data-tone="warn" role="status">
          <span>{t('preview.failed')}</span>
        </p>
      ) : null}
    </div>
  )
}
