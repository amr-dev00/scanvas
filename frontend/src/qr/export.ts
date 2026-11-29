import QRCodeStyling from 'qr-code-styling'
import { toQrOptions } from './design'
import type { DesignState } from './design'
import { composeFramedSvg, FRAME_FONT, frameLayout } from './frame'
import type { FrameLayout, LabelMode } from './frame'

/** The code is always built as SVG at this size; PNG and PDF are produced from it. */
const BASE = 1024

async function codeSvg(data: string, design: DesignState): Promise<string> {
  const qr = new QRCodeStyling(toQrOptions(design, data, BASE))
  const raw = await qr.getRawData('svg')
  if (!raw) throw new Error('empty svg')
  return typeof (raw as Blob).text === 'function' ? (raw as Blob).text() : String(raw)
}

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function loadSvgImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('svg image failed'))
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })
}

/** Draws the frame label with the page's own font, so Arabic is shaped and the face matches the screen. */
async function drawLabel(ctx: CanvasRenderingContext2D, l: FrameLayout, scale: number) {
  if (!l.band || !l.label) return
  const font = `600 ${l.fontSize * scale}px ${FRAME_FONT}`
  try {
    await document.fonts.load(font, l.label)
  } catch {
    // fall back to whatever face the browser picks
  }
  ctx.save()
  ctx.font = font
  ctx.fillStyle = l.textColour
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.direction = l.rtl ? 'rtl' : 'ltr'
  ctx.fillText(l.label, (l.band.x + l.band.w / 2) * scale, (l.band.y + l.band.h / 2) * scale)
  ctx.restore()
}

async function rasterise(svg: string, l: FrameLayout, width: number): Promise<HTMLCanvasElement> {
  const scale = width / l.width
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(l.width * scale)
  canvas.height = Math.round(l.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas')
  const img = await loadSvgImage(svg)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  await drawLabel(ctx, l, scale)
  return canvas
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('png failed'))), 'image/png'))
}

export async function framedSvg(data: string, design: DesignState, label: LabelMode = 'text'): Promise<string> {
  return composeFramedSvg(await codeSvg(data, design), design, BASE, { label })
}

export async function downloadSvg(data: string, design: DesignState, name = 'scanvas-qr') {
  save(new Blob([await framedSvg(data, design)], { type: 'image/svg+xml' }), `${name}.svg`)
}

export async function downloadPng(data: string, design: DesignState, px: number, name = 'scanvas-qr') {
  const l = frameLayout(design, BASE)
  const canvas = await rasterise(await framedSvg(data, design, 'omit'), design.frame.style === 'none' ? { ...l, band: null } : l, px)
  save(await toBlob(canvas), `${name}-${px}.png`)
}

/** A label rendered once at high resolution, for the PDF (vector code, raster label). */
async function labelImage(l: FrameLayout, bandColour: string): Promise<string | null> {
  if (!l.band || !l.label) return null
  const scale = 4
  const canvas = document.createElement('canvas')
  canvas.width = l.band.w * scale
  canvas.height = l.band.h * scale
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = bandColour
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await drawLabel(ctx, { ...l, band: { x: 0, y: 0, w: l.band.w, h: l.band.h } }, scale)
  return canvas.toDataURL('image/png')
}

export async function downloadPdf(data: string, design: DesignState, name = 'scanvas-qr') {
  const [{ jsPDF }] = await Promise.all([import('jspdf'), import('svg2pdf.js')])
  const l = frameLayout(design, BASE)
  const image = design.frame.style === 'none' ? null : await labelImage(l, design.frame.colour)
  const svg = await framedSvg(data, design, image ? { image } : 'omit')
  const el = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement as unknown as SVGElement
  const doc = new jsPDF({ compress: true, unit: 'pt', format: [l.width, l.height], orientation: l.height > l.width ? 'portrait' : 'landscape' })
  await doc.svg(el, { x: 0, y: 0, width: l.width, height: l.height })
  doc.save(`${name}.pdf`)
}
