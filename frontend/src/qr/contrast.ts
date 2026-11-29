import type { DesignState } from './design'

export type Rgb = [number, number, number]

export function parseHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1]
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb
}

export function relativeLuminance(hex: string): number {
  const rgb = parseHex(hex)
  if (!rgb) return 0
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  const [hi, lo] = la > lb ? [la, lb] : [lb, la]
  return (hi + 0.05) / (lo + 0.05)
}

export type ScanReason = 'low-contrast' | 'inverted'

export interface Scannability {
  ok: boolean
  /** The weakest contrast among the code's colours, rounded to one decimal. */
  ratio: number
  reasons: ScanReason[]
}

export const MIN_CONTRAST = 4

export function scannability(design: DesignState): Scannability {
  // A transparent code is printed or placed on something we can't see; assume white paper.
  const bg = design.transparent ? '#ffffff' : design.bg
  const colours = [design.fg, design.cornerColour]
  if (design.fgMode === 'gradient') colours.push(design.fg2)
  const ratio = Math.min(...colours.map((c) => contrastRatio(c, bg)))
  const bgLum = relativeLuminance(bg)
  const reasons: ScanReason[] = []
  if (ratio < MIN_CONTRAST) reasons.push('low-contrast')
  if (colours.some((c) => relativeLuminance(c) > bgLum)) reasons.push('inverted')
  return { ok: reasons.length === 0, ratio: Math.round(ratio * 10) / 10, reasons }
}
