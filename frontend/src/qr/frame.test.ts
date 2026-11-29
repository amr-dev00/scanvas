import { describe, expect, it } from 'vitest'
import { composeFramedSvg, FRAME_PRESETS, frameLayout, isRtlText, svgBody } from './frame'
import { defaultDesign } from './design'
import type { DesignState } from './design'

const QR = '<?xml version="1.0" standalone="no"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><defs><clipPath id="c"/></defs><rect width="100" height="100" fill="#fff"/></svg>'

const d = (frame: Partial<DesignState['frame']>, p: Partial<DesignState> = {}): DesignState => ({
  ...defaultDesign,
  ...p,
  frame: { ...defaultDesign.frame, ...frame },
})

describe('frame', () => {
  it('has English and Arabic presets that fit the label limit', () => {
    for (const list of Object.values(FRAME_PRESETS)) {
      expect(list.length).toBeGreaterThan(2)
      for (const s of list) expect(Array.from(s).length).toBeLessThanOrEqual(24)
    }
  })

  it('returns the code unchanged without a frame', () => {
    expect(composeFramedSvg(QR, d({ style: 'none', label: 'Scan me' }), 100)).toBe(QR)
  })

  it('extracts the inner body of the code SVG', () => {
    expect(svgBody(QR)).toBe('<defs><clipPath id="c"/></defs><rect width="100" height="100" fill="#fff"/>')
  })

  it('a box frame grows the canvas, keeps the code at its size and puts the label in a band', () => {
    const l = frameLayout(d({ style: 'box', label: 'Scan me' }), 100)
    expect(l.width).toBe(112)
    expect(l.height).toBe(112 + 18)
    expect(l.band).toEqual({ x: 0, y: 112, w: 112, h: 18 })
    const svg = composeFramedSvg(QR, d({ style: 'box', label: 'Scan me' }), 100)
    expect(svg).toContain('viewBox="0 0 112 130"')
    expect(svg).toContain('<g transform="translate(6 6)">')
    expect(svg).toContain('>Scan me</text>')
    expect(svg).not.toContain('<?xml version="1.0" standalone="no"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="100"')
  })

  it('escapes the label and clamps it to 24 characters', () => {
    const svg = composeFramedSvg(QR, d({ style: 'banner', label: '<b>&"Fish" & chips for everyone' }), 100)
    expect(svg).toContain('&lt;b&gt;&amp;&quot;Fish&quot; &amp; chips for e</text>')
    expect(svg).not.toContain('<b>')
  })

  it('sets right-to-left direction for Arabic labels', () => {
    expect(isRtlText('امسح للدفع')).toBe(true)
    expect(isRtlText('Scan me')).toBe(false)
    expect(composeFramedSvg(QR, d({ style: 'banner', label: 'امسح للدفع' }), 100)).toContain('direction="rtl"')
  })

  it('picks a readable label colour for the band', () => {
    expect(frameLayout(d({ style: 'box', label: 'x', colour: '#2b1d14' }), 100).textColour).toBe('#ffffff')
    expect(frameLayout(d({ style: 'box', label: 'x', colour: '#f1e3c6' }), 100).textColour).toBe('#2b1d14')
  })

  it('a banner without a label adds nothing; a box without a label is just the border', () => {
    expect(composeFramedSvg(QR, d({ style: 'banner', label: '  ' }), 100)).toBe(QR)
    const l = frameLayout(d({ style: 'box', label: '' }), 100)
    expect(l.band).toBeNull()
    expect(l.height).toBe(112)
  })

  it('can leave the label out for canvas or image drawing', () => {
    const svg = composeFramedSvg(QR, d({ style: 'box', label: 'Scan me' }), 100, { label: 'omit' })
    expect(svg).not.toContain('<text')
    const img = composeFramedSvg(QR, d({ style: 'box', label: 'Scan me' }), 100, { label: { image: 'data:image/png;base64,AA' } })
    expect(img).toContain('<image')
    expect(img).toContain('data:image/png;base64,AA')
  })
})
