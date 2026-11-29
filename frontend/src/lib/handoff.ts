import type { DesignState } from '../qr/design'
import type { WebsiteContent } from '../qr/types'

/**
 * "Make it editable and trackable" while signed out: the generator's content and style wait in
 * sessionStorage (this tab only) until the person has signed up. Plan 4 turns it into a hosted code.
 */
export interface Handoff {
  type: 'website'
  content: WebsiteContent
  design: DesignState
}

const KEY = 'sv.handoff'

export function saveHandoff(h: Handoff): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(h))
  } catch {
    // a large logo can exceed the quota: keep the rest
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ ...h, design: { ...h.design, logo: null } }))
    } catch {
      // storage unavailable; the person retypes the link
    }
  }
}

export function peekHandoff(): Handoff | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const h = JSON.parse(raw) as Handoff
    return h?.type === 'website' && typeof h.content?.url === 'string' ? h : null
  } catch {
    return null
  }
}

export function takeHandoff(): Handoff | null {
  const h = peekHandoff()
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // ignore
  }
  return h
}
