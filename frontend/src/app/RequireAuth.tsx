import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useI18n } from '../i18n/i18n'
import { useAuth } from '../lib/auth'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const { user, loading } = useAuth()
  if (loading) return <p className="wrap page-pad muted">{t('common.loading')}</p>
  if (!user) return <Navigate to="/login" replace />
  return children
}
