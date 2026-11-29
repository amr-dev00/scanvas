import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import en from './en'
import type { MessageKey } from './en'
import ar from './ar'
import { api } from '../lib/api'

export type Locale = 'en' | 'ar'
export type { MessageKey }
export type Vars = Record<string, string | number>

const DICTS: Record<Locale, Record<MessageKey, string>> = { en, ar }
const STORAGE_KEY = 'sv.locale'

export function isLocale(v: unknown): v is Locale {
  return v === 'en' || v === 'ar'
}

export function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))
}

function readStored(): Locale | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return isLocale(v) ? v : null
  } catch {
    return null
  }
}

function store(l: Locale) {
  try {
    localStorage.setItem(STORAGE_KEY, l)
  } catch {
    // private mode: the choice lasts for this page only
  }
}

/** ?lang= (shared links) → stored choice → an Arabic browser → English. */
export function initialLocale(): Locale {
  const fromUrl = new URLSearchParams(window.location.search).get('lang')
  if (isLocale(fromUrl)) return fromUrl
  const stored = readStored()
  if (stored) return stored
  const nav = typeof navigator !== 'undefined' ? navigator.language : ''
  return nav?.toLowerCase().startsWith('ar') ? 'ar' : 'en'
}

export interface I18nValue {
  locale: Locale
  dir: 'ltr' | 'rtl'
  t: (key: MessageKey, vars?: Vars) => string
  has: (key: string) => key is MessageKey
  setLocale: (l: Locale) => void
}

const I18nContext = createContext<I18nValue | null>(null)

interface Props {
  children: ReactNode
  signedIn?: boolean
  userLocale?: Locale | null
  onUserUpdated?: (user: unknown) => void
}

export function I18nProvider({ children, signedIn = false, userLocale = null, onUserUpdated }: Props) {
  const [locale, setLocaleState] = useState<Locale>(() => userLocale ?? initialLocale())
  const updatedRef = useRef(onUserUpdated)
  updatedRef.current = onUserUpdated

  // A signed-in user's stored choice wins when it arrives.
  useEffect(() => {
    if (userLocale) setLocaleState(userLocale)
  }, [userLocale])

  useLayoutEffect(() => {
    const html = document.documentElement
    html.lang = locale
    html.dir = locale === 'ar' ? 'rtl' : 'ltr'
  }, [locale])

  const setLocale = useCallback(
    (l: Locale) => {
      setLocaleState(l)
      store(l)
      if (signedIn) {
        api<{ user: unknown }>('/me', { method: 'PATCH', body: { locale: l } })
          .then((res) => updatedRef.current?.(res.user))
          .catch(() => {
            // the choice still applies on this device; the server copy updates next time
          })
      }
    },
    [signedIn],
  )

  const value = useMemo<I18nValue>(() => {
    const dict = DICTS[locale]
    return {
      locale,
      dir: locale === 'ar' ? 'rtl' : 'ltr',
      t: (key, vars) => interpolate(dict[key] ?? en[key] ?? key, vars),
      has: (key: string): key is MessageKey => key in dict,
      setLocale,
    }
  }, [locale, setLocale])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider')
  return ctx
}
