import {
  CORNER_DOT_TYPES, CORNER_SQUARE_TYPES, clampLabel, defaultDesign, DOT_TYPES, MAX_LOGO, MAX_MARGIN, MIN_LOGO,
} from '../qr/design'
import type { DesignState } from '../qr/design'
import { uploadFile } from './uploads'

const HEX = /^#[0-9a-f]{6}$/i
const OWN_LOGO = /^\/s-assets\/u\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const INLINE_LOGO = /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i

const record = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
const colour = (v: unknown, fallback: string) => (typeof v === 'string' && HEX.test(v) ? v : fallback)
const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback
const between = (v: unknown, lo: number, hi: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback

/** Stored styles are not checked field by field by the server, so every field is checked here. */
export function parseDesign(raw: unknown): DesignState {
  const s = record(raw)
  const f = record(s.frame)
  const d = defaultDesign
  const logo = typeof s.logo === 'string' && (OWN_LOGO.test(s.logo) || INLINE_LOGO.test(s.logo)) ? s.logo : null
  return {
    fgMode: oneOf(s.fgMode, ['solid', 'gradient'] as const, d.fgMode),
    fg: colour(s.fg, d.fg),
    fg2: colour(s.fg2, d.fg2),
    bg: colour(s.bg, d.bg),
    transparent: typeof s.transparent === 'boolean' ? s.transparent : d.transparent,
    dotType: oneOf(s.dotType, DOT_TYPES, d.dotType),
    cornerSquareType: oneOf(s.cornerSquareType, CORNER_SQUARE_TYPES, d.cornerSquareType),
    cornerDotType: oneOf(s.cornerDotType, CORNER_DOT_TYPES, d.cornerDotType),
    cornerColour: colour(s.cornerColour, d.cornerColour),
    logo,
    logoSize: between(s.logoSize, MIN_LOGO, MAX_LOGO, d.logoSize),
    margin: between(s.margin, 0, MAX_MARGIN, d.margin),
    errorCorrection: oneOf(s.errorCorrection, ['L', 'M', 'Q', 'H'] as const, d.errorCorrection),
    frame: {
      style: oneOf(f.style, ['none', 'box', 'banner'] as const, d.frame.style),
      label: typeof f.label === 'string' ? clampLabel(f.label) : d.frame.label,
      colour: colour(f.colour, d.frame.colour),
    },
  }
}

function dataUrlBlob(url: string): Blob {
  const [head, data] = url.split(',', 2)
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
  return new Blob([bytes], { type: head.slice(5, head.indexOf(';')) })
}

/** The server caps a style at 8 KB, so a logo picked from this device is uploaded and saved by address. */
export async function prepareStyle(design: DesignState): Promise<DesignState> {
  if (!design.logo?.startsWith('data:')) return design
  const upload = await uploadFile('logo', dataUrlBlob(design.logo))
  return { ...design, logo: upload.url }
}
