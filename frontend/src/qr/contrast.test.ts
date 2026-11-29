import { describe, expect, it } from 'vitest'
import { contrastRatio, parseHex, relativeLuminance, scannability } from './contrast'
import { defaultDesign } from './design'
import type { DesignState } from './design'

const d = (p: Partial<DesignState>): DesignState => ({ ...defaultDesign, ...p })

describe('colour maths', () => {
  it('parses #rgb and #rrggbb, rejects junk', () => {
    expect(parseHex('#fff')).toEqual([255, 255, 255])
    expect(parseHex('#1F4E8C')).toEqual([31, 78, 140])
    expect(parseHex('blue')).toBeNull()
  })

  it('computes WCAG luminance and contrast', () => {
    expect(relativeLuminance('#000000')).toBe(0)
    expect(relativeLuminance('#ffffff')).toBe(1)
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
  })
})

describe('scannability', () => {
  it('the default design is fine', () => {
    const s = scannability(defaultDesign)
    expect(s.ok).toBe(true)
    expect(s.reasons).toEqual([])
  })

  it('warns below 4:1', () => {
    const s = scannability(d({ fg: '#999999', cornerColour: '#999999', bg: '#ffffff' }))
    expect(s.ok).toBe(false)
    expect(s.reasons).toContain('low-contrast')
    expect(s.ratio).toBeLessThan(4)
  })

  it('flags a light code on a dark background even at high contrast', () => {
    const s = scannability(d({ fg: '#ffffff', cornerColour: '#ffffff', bg: '#000000' }))
    expect(s.ratio).toBeCloseTo(21, 0)
    expect(s.reasons).toEqual(['inverted'])
  })

  it('uses the weakest colour: second gradient stop and corner colour count', () => {
    expect(scannability(d({ fgMode: 'gradient', fg: '#000000', fg2: '#cccccc' })).reasons).toContain('low-contrast')
    expect(scannability(d({ fgMode: 'solid', fg: '#000000', fg2: '#cccccc' })).ok).toBe(true)
    expect(scannability(d({ cornerColour: '#eeeeee' })).ok).toBe(false)
  })

  it('treats a transparent background as white paper', () => {
    expect(scannability(d({ transparent: true, bg: '#000000', fg: '#2b1d14', cornerColour: '#2b1d14' })).ok).toBe(true)
  })
})
