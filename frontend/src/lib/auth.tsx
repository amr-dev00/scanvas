import { createContext, useCallback, useContext, useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { api, ApiError, setOnSessionLost } from './api'
import { takeHandoff } from './handoff'
import type { Locale } from '../i18n/i18n'

export interface PublicUser {
  id: string
  email: string
  name: string
  locale: Locale
  role: 'user' | 'admin'
  plan: 'trial' | 'paid' | 'expired'
  trialEndsAt: string | null
  emailVerified: boolean
}

export const ME_KEY = ['me'] as const
/** Written on sign-out so that other open tabs forget the person too. */
const SIGNED_OUT_KEY = 'sv.signedOut'

interface AuthValue {
  user: PublicUser | null
  loading: boolean
  setUser: (u: PublicUser | null) => void
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

async function fetchMe(): Promise<PublicUser | null> {
  try {
    return (await api<{ user: PublicUser }>('/me')).user
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) return null
    // Anything else keeps the last answer. With none yet, the person is a visitor and the generator still works.
    throw err
  }
}

/** Nothing one person fetched may be shown to the next person on this browser. */
function forgetUser(qc: QueryClient) {
  qc.removeQueries({ predicate: (q) => q.queryKey[0] !== ME_KEY[0] && q.queryKey[0] !== 'config' })
  qc.setQueryData(ME_KEY, null)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ME_KEY, queryFn: fetchMe, retry: false, staleTime: 5 * 60_000 })

  useEffect(() => {
    // The pending link is kept: after a lost session it is usually the same person signing in again.
    setOnSessionLost(() => forgetUser(qc))
    return () => setOnSessionLost(null)
  }, [qc])

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key === SIGNED_OUT_KEY && e.newValue) forgetUser(qc)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [qc])

  const setUser = useCallback((u: PublicUser | null) => qc.setQueryData(ME_KEY, u), [qc])

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } finally {
      takeHandoff()
      forgetUser(qc)
      try {
        localStorage.setItem(SIGNED_OUT_KEY, String(Date.now()))
      } catch {
        // storage unavailable: there is nothing shared between tabs to clear
      }
    }
  }, [qc])

  const value = useMemo<AuthValue>(
    () => ({ user: q.data ?? null, loading: q.isPending, setUser, logout }),
    [q.data, q.isPending, setUser, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
