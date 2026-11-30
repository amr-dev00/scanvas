import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { I18nProvider } from '../i18n/i18n'
import { ME_KEY, useAuth } from './auth'
import type { PublicUser } from './auth'

/** Feeds the signed-in user's locale into i18n and stores the server's answer after a switch. */
export function I18nFromAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const qc = useQueryClient()
  return (
    <I18nProvider
      signedIn={Boolean(user)}
      userLocale={user?.locale ?? null}
      onUserUpdated={(u) => qc.setQueryData(ME_KEY, u as PublicUser)}
    >
      {children}
    </I18nProvider>
  )
}
