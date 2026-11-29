import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nProvider, initialLocale, interpolate, useI18n } from './i18n'
import en from './en'
import ar from './ar'
import { LangSwitch } from '../components/LangSwitch'
import { __resetApiForTests } from '../lib/api'

function Probe() {
  const { t } = useI18n()
  return <p>{t('home.title')}</p>
}

afterEach(() => {
  vi.unstubAllGlobals()
  __resetApiForTests()
  window.history.replaceState(null, '', '/')
})

describe('i18n', () => {
  it('every English key has a non-empty Arabic message with the same placeholders', () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(ar[key], key).toBeTruthy()
      const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
      expect(vars(ar[key]), key).toBe(vars(en[key]))
    }
  })

  it('interpolates variables', () => {
    expect(interpolate('{n} of {max}', { n: 3, max: 500 })).toBe('3 of 500')
  })

  it('defaults to English, then a stored choice, then ?lang=, then an Arabic browser', () => {
    expect(initialLocale()).toBe('en')
    vi.stubGlobal('navigator', { language: 'ar-EG' })
    expect(initialLocale()).toBe('ar')
    localStorage.setItem('sv.locale', 'en')
    expect(initialLocale()).toBe('en')
    window.history.replaceState(null, '', '/?lang=ar')
    expect(initialLocale()).toBe('ar')
  })

  it('switching to Arabic flips dir and lang on <html> and persists for visitors', async () => {
    render(
      <I18nProvider>
        <LangSwitch />
        <Probe />
      </I18nProvider>,
    )
    expect(document.documentElement.getAttribute('dir')).toBe('ltr')
    expect(document.documentElement.lang).toBe('en')
    await userEvent.click(screen.getByRole('button', { name: 'العربية' }))
    expect(document.documentElement.getAttribute('dir')).toBe('rtl')
    expect(document.documentElement.lang).toBe('ar')
    expect(screen.getByText(ar['home.title'])).toBeInTheDocument()
    expect(localStorage.getItem('sv.locale')).toBe('ar')
  })

  it('a stored Arabic choice survives a reload', () => {
    localStorage.setItem('sv.locale', 'ar')
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    )
    expect(document.documentElement.getAttribute('dir')).toBe('rtl')
    expect(screen.getByText(ar['home.title'])).toBeInTheDocument()
  })

  it('signed in, the switch sends PATCH /api/me {locale} and reports the updated user', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ user: { id: 'u1', locale: 'ar' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const updated = vi.fn()
    render(
      <I18nProvider signedIn userLocale="en" onUserUpdated={updated}>
        <LangSwitch />
      </I18nProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'العربية' }))
    await act(async () => {})
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/me')
    expect(init.method).toBe('PATCH')
    expect(JSON.parse(String(init.body))).toEqual({ locale: 'ar' })
    expect(updated).toHaveBeenCalledWith({ id: 'u1', locale: 'ar' })
    expect(document.documentElement.getAttribute('dir')).toBe('rtl')
  })

  it("adopts the signed-in user's stored locale", () => {
    render(
      <I18nProvider signedIn userLocale="ar">
        <Probe />
      </I18nProvider>,
    )
    expect(document.documentElement.lang).toBe('ar')
  })
})
