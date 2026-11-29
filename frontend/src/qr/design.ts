import type { Options } from 'qr-code-styling'

/** Everything the designer lets a person change. Stored as-is in saved styles (Plan 4). */

export const DOT_TYPES = ['square', 'rounded', 'dots', 'classy', 'classy-rounded', 'extra-rounded'] as const
export type DotShape = (typeof DOT_TYPES)[number]
export const CORNER_SQUARE_TYPES = ['square', 'extra-rounded', 'dot'] as const
export type CornerSquareShape = (typeof CORNER_SQUARE_TYPES)[number]
export const CORNER_DOT_TYPES = ['square', 'dot'] as const
export type CornerDotShape = (typeof CORNER_DOT_TYPES)[number]
export type FrameStyle = 'none' | 'box' | 'banner'
export type EcLevel = 'L' | 'M' | 'Q' | 'H'

export interface DesignState {
  fgMode: 'solid' | 'gradient'
  fg: string
  fg2: string
  bg: string
  transparent: boolean
  dotType: DotShape
  cornerSquareType: CornerSquareShape
  cornerDotType: CornerDotShape
  cornerColour: string
  logo: string | null
  logoSize: number
  /** Quiet zone as a share of the width (0 – 0.1). */
  margin: number
  errorCorrection: EcLevel
  frame: { style: FrameStyle; label: string; colour: string }
}

export const MAX_LOGO = 0.25
export const MIN_LOGO = 0.1
export const MAX_LABEL = 24
export const MAX_MARGIN = 0.1

export const defaultDesign: DesignState = {
  fgMode: 'solid',
  fg: '#2b1d14',
  fg2: '#1f4e8c',
  bg: '#ffffff',
  transparent: false,
  dotType: 'square',
  cornerSquareType: 'square',
  cornerDotType: 'square',
  cornerColour: '#2b1d14',
  logo: null,
  logoSize: 0.22,
  margin: 0.04,
  errorCorrection: 'Q',
  frame: { style: 'none', label: '', colour: '#2b1d14' },
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo))

export function clampLabel(label: string): string {
  return Array.from(label.trim()).slice(0, MAX_LABEL).join('').trim()
}

export function effectiveEc(design: DesignState): EcLevel {
  return design.logo ? 'H' : design.errorCorrection
}

/**
 * qr-code-styling's bundled encoder keeps only the low 8 bits of each character in byte mode, which
 * garbles anything outside Latin-1 (Arabic, emoji) and mis-encodes Latin-1 letters such as é as non-UTF-8.
 * Handing it the UTF-8 bytes, one character per byte, produces a standard UTF-8 byte-mode code.
 */
export function toByteString(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let out = ''
  for (const b of bytes) out += String.fromCharCode(b)
  return out
}

export function toQrOptions(design: DesignState, data: string, size: number): Options {
  const gradient =
    design.fgMode === 'gradient'
      ? {
          type: 'linear' as const,
          rotation: Math.PI / 4,
          colorStops: [
            { offset: 0, color: design.fg },
            { offset: 1, color: design.fg2 },
          ],
        }
      : undefined

  return {
    type: 'svg',
    width: size,
    height: size,
    data: toByteString(data),
    margin: Math.round(size * clamp(design.margin, 0, MAX_MARGIN)),
    qrOptions: { errorCorrectionLevel: effectiveEc(design) },
    image: design.logo ?? undefined,
    imageOptions: {
      imageSize: clamp(design.logoSize, MIN_LOGO, MAX_LOGO),
      margin: Math.round(size / 128),
      hideBackgroundDots: true,
      saveAsBlob: true,
      crossOrigin: 'anonymous',
    },
    dotsOptions: { type: design.dotType, color: design.fg, gradient },
    cornersSquareOptions: { type: design.cornerSquareType, color: design.cornerColour },
    cornersDotOptions: { type: design.cornerDotType, color: design.cornerColour },
    backgroundOptions: { color: design.transparent ? 'transparent' : design.bg },
  }
}
