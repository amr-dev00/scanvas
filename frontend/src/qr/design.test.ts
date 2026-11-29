import { describe, expect, it } from 'vitest'
import { clampLabel, defaultDesign, MAX_LABEL, MAX_LOGO, toByteString, toQrOptions } from './design'
import type { DesignState } from './design'

const LOGO = 'data:image/png;base64,iVBORw0KGgo='

function d(patch: Partial<DesignState>): DesignState {
  return { ...defaultDesign, ...patch, frame: { ...defaultDesign.frame, ...(patch.frame ?? {}) } }
}

describe('toQrOptions', () => {
  it('maps the defaults to an SVG with solid colours and the chosen error correction', () => {
    const o = toQrOptions(defaultDesign, 'https://a.eg', 1024)
    expect(o.type).toBe('svg')
    expect(o.width).toBe(1024)
    expect(o.height).toBe(1024)
    expect(o.data).toBe('https://a.eg')
    expect(o.qrOptions?.errorCorrectionLevel).toBe(defaultDesign.errorCorrection)
    expect(o.dotsOptions).toEqual({ type: defaultDesign.dotType, color: defaultDesign.fg, gradient: undefined })
    expect(o.backgroundOptions?.color).toBe(defaultDesign.bg)
    expect(o.image).toBeUndefined()
  })

  it('a logo forces error correction H, whatever the user chose', () => {
    for (const level of ['L', 'M', 'Q', 'H'] as const) {
      const o = toQrOptions(d({ errorCorrection: level, logo: LOGO }), 'x', 512)
      expect(o.qrOptions?.errorCorrectionLevel).toBe('H')
      expect(o.image).toBe(LOGO)
    }
  })

  it('caps the logo at a quarter of the width, even when the state asks for more', () => {
    expect(MAX_LOGO).toBe(0.25)
    expect(toQrOptions(d({ logo: LOGO, logoSize: 0.6 }), 'x', 512).imageOptions?.imageSize).toBe(0.25)
    expect(toQrOptions(d({ logo: LOGO, logoSize: 0.18 }), 'x', 512).imageOptions?.imageSize).toBe(0.18)
    expect(toQrOptions(d({ logo: LOGO, logoSize: -1 }), 'x', 512).imageOptions?.imageSize).toBeGreaterThan(0)
  })

  it('removing the logo restores the user level', () => {
    expect(toQrOptions(d({ errorCorrection: 'M', logo: null }), 'x', 512).qrOptions?.errorCorrectionLevel).toBe('M')
  })

  it('maps two colours to a linear gradient on the dots', () => {
    const o = toQrOptions(d({ fgMode: 'gradient', fg: '#1f4e8c', fg2: '#2b1d14' }), 'x', 512)
    expect(o.dotsOptions?.gradient).toEqual({
      type: 'linear',
      rotation: Math.PI / 4,
      colorStops: [
        { offset: 0, color: '#1f4e8c' },
        { offset: 1, color: '#2b1d14' },
      ],
    })
  })

  it('transparent background becomes "transparent"', () => {
    expect(toQrOptions(d({ transparent: true }), 'x', 512).backgroundOptions?.color).toBe('transparent')
  })

  it('maps corner shapes and colour, and margin as a share of the size', () => {
    const o = toQrOptions(d({ cornerSquareType: 'extra-rounded', cornerDotType: 'dot', cornerColour: '#1f4e8c', margin: 0.05 }), 'x', 2048)
    expect(o.cornersSquareOptions).toEqual({ type: 'extra-rounded', color: '#1f4e8c' })
    expect(o.cornersDotOptions).toEqual({ type: 'dot', color: '#1f4e8c' })
    expect(o.margin).toBe(102)
  })
})

describe('UTF-8 payloads', () => {
  // qr-code-styling's bundled encoder keeps only the low 8 bits of each character, so non-ASCII text
  // (Café, Arabic) must be handed over as UTF-8 bytes, one character per byte.
  it('turns text into a UTF-8 byte string and leaves ASCII alone', () => {
    expect(toByteString('https://a.eg/x?y=1')).toBe('https://a.eg/x?y=1')
    expect(toByteString('Café')).toBe('CafÃ©')
    expect(toByteString('مرحبا')).toHaveLength(10)
    for (const ch of toByteString('شكرا 😀')) expect(ch.charCodeAt(0)).toBeLessThan(256)
  })

  it('toQrOptions passes the byte string as data', () => {
    expect(toQrOptions(defaultDesign, 'WIFI:T:WPA;S:Café;;', 512).data).toBe('WIFI:T:WPA;S:CafÃ©;;')
  })
})

describe('clampLabel', () => {
  it('keeps at most 24 characters, counting Arabic letters and emoji as one each', () => {
    expect(MAX_LABEL).toBe(24)
    expect(clampLabel('Scan to see today’s menu and order')).toHaveLength(24)
    expect(Array.from(clampLabel('امسح الكود لعرض المنيو الخاص بنا اليوم'))).toHaveLength(24)
    expect(clampLabel('  Scan me ')).toBe('Scan me')
  })
})
