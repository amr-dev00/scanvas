import { describe, expect, it, vi } from 'vitest'
import { parseDesign, prepareStyle } from './style'
import { defaultDesign } from '../qr/design'

const LOGO = '/s-assets/u/1b4e28ba-2fa1-11d2-883f-0016d3cca427'

describe('parseDesign', () => {
  it.each([{}, null, 'x', []])('gives the defaults for %j', (raw) => expect(parseDesign(raw)).toEqual(defaultDesign))

  it('keeps good fields and replaces bad ones', () => {
    const d = parseDesign({ fg: '#123456', bg: 'url(x)', dotType: 'stars', logoSize: 9, margin: -1, frame: { style: 'box', label: 'x'.repeat(40) } })
    expect(d.fg).toBe('#123456')
    expect(d.bg).toBe(defaultDesign.bg)
    expect(d.dotType).toBe('square')
    expect(d.logoSize).toBe(0.25)
    expect(d.margin).toBe(0)
    expect(d.frame).toEqual({ style: 'box', label: 'x'.repeat(24), colour: defaultDesign.frame.colour })
  })

  it('accepts only our own uploads or an inline image as a logo', () => {
    expect(parseDesign({ logo: LOGO }).logo).toBe(LOGO)
    expect(parseDesign({ logo: 'data:image/png;base64,AAAA' }).logo).toBe('data:image/png;base64,AAAA')
    for (const logo of ['https://evil.example/p.png', '//evil.example/p.png', `${LOGO}/../x`, 'data:image/svg+xml;base64,AAAA']) {
      expect(parseDesign({ logo }).logo).toBeNull()
    }
  })
})

describe('prepareStyle', () => {
  it('uploads an inline logo and stores its address instead', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ upload: { url: LOGO } }), { status: 201 }))
    vi.stubGlobal('fetch', fetchMock)
    const out = await prepareStyle({ ...defaultDesign, logo: 'data:image/png;base64,iVBORw0KGgo=' })
    expect(out.logo).toBe(LOGO)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/uploads')
    expect((init.body as FormData).get('kind')).toBe('logo')
    expect((init.body as FormData).get('file')).toBeInstanceOf(Blob)
    vi.unstubAllGlobals()
  })

  it('leaves a style without an inline logo alone', async () => {
    const design = { ...defaultDesign, logo: LOGO }
    await expect(prepareStyle(design)).resolves.toBe(design)
  })
})
