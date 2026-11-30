import type { DesignState } from '../qr/design'
import type { WebsiteContent } from '../qr/types'

/**
 * "Make it editable and trackable": the generator's link and style wait on this device until the person
 * creates the code from the dashboard. localStorage, so it survives confirming the email in a new tab;
 * it expires after seven days and is cleared on sign-out.
 */
export interface Handoff {
  type: 'website'
  content: WebsiteContent
  design: DesignState
  /** Absent while saved by a visitor, who has no account yet. */
  ownerId?: string
}

const KEY = 'sv.handoff'
const LIFETIME = 7 * 86_400_000

export function saveHandoff(h: Handoff): void {
  const savedAt = Date.now()
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...h, savedAt }))
  } catch {
    // a large logo can exceed the quota: keep the rest
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...h, design: { ...h.design, logo: null }, savedAt }))
    } catch {
      // storage unavailable; the person retypes the link
    }
  }
}

export function peekHandoff(): Handoff | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const { savedAt, ...h } = JSON.parse(raw) as Handoff & { savedAt?: unknown }
    if (typeof savedAt !== 'number' || Date.now() - savedAt > LIFETIME) {
      localStorage.removeItem(KEY)
      return null
    }
    return h.type === 'website' && typeof h.content?.url === 'string' ? h : null
  } catch {
    return null
  }
}

/** The pending link for this person. One that belongs to someone else is removed, never shown. */
export function claimHandoff(userId: string): Handoff | null {
  const h = peekHandoff()
  if (!h) return null
  if (h.ownerId && h.ownerId !== userId) {
    takeHandoff()
    return null
  }
  if (!h.ownerId) {
    try {
      const stored = JSON.parse(localStorage.getItem(KEY)!) as object
      localStorage.setItem(KEY, JSON.stringify({ ...stored, ownerId: userId }))
    } catch {
      // storage unavailable: nothing to mark
    }
  }
  return { ...h, ownerId: userId }
}

export function takeHandoff(): Handoff | null {
  const h = peekHandoff()
  try {
    localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
  return h
}
