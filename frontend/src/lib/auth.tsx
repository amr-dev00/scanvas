import { createContext, useCallback, useContext, useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, setOnSessionLost } from './api'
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
  } catch {
    // 401 after a failed refresh, or the API is unreachable: treat as a visitor; the generator still works.
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ME_KEY, queryFn: fetchMe, retry: false, staleTime: 5 * 60_000 })

  useEffect(() => {
    setOnSessionLost(() => qc.setQueryData(ME_KEY, null))
    return () => setOnSessionLost(null)
  }, [qc])

  const setUser = useCallback((u: PublicUser | null) => qc.setQueryData(ME_KEY, u), [qc])

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } finally {
      qc.setQueryData(ME_KEY, null)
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
