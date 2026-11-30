import type { MessageKey } from '../i18n/i18n'
import { useAuth } from './auth'
import { useAppConfig, useCodes } from './codes'

/**
 * Why this person cannot create an editable code right now, as a message key, or null when they can.
 * It only explains early: the server enforces the same rules.
 */
export function useHostedBlock(needed = true): MessageKey | null {
  const { user } = useAuth()
  // The list is only needed to count a trial's codes.
  const codes = useCodes(needed && user?.plan === 'trial')
  const config = useAppConfig()
  if (!user || !needed) return null
  if (user.plan === 'expired') return 'errors.PLAN_LOCKED'
  if (!user.emailVerified) return 'errors.EMAIL_NOT_VERIFIED'
  const quota = config.data?.trialHostedQuota
  const used = codes.data?.filter((c) => c.kind === 'hosted').length ?? 0
  return user.plan === 'trial' && quota !== undefined && used >= quota ? 'errors.QUOTA_REACHED' : null
}
