import { clampLabel } from './design'
import type { DesignState } from './design'
import { contrastRatio } from './contrast'
import type { Locale } from '../i18n/i18n'

/** Call-to-action suggestions. Each fits the 24-character limit. */
export const FRAME_PRESETS: Record<Locale, string[]> = {
  en: ['Scan me', 'Scan to pay', 'Scan for the menu', 'Save my contact', 'Join our Wi‑Fi'],
  ar: ['امسح الكود', 'امسح للدفع', 'امسح لعرض المنيو', 'احفظ رقمي', 'اتصل بالواي فاي'],
}

export const FRAME_FONT = "'Readex Pro Variable', 'Readex Pro', 'Segoe UI', Tahoma, Arial, sans-serif"

export interface FrameLayout {
  width: number
  height: number
  /** Where the code sits inside the framed canvas. */
  offset: number
  border: number
  band: { x: number; y: number; w: number; h: number } | null
  label: string
  fontSize: number
  textColour: string
  rtl: boolean
}

export function isRtlText(s: string): boolean {
  return /[֐-ࣿיִ-﷿ﹰ-﻿]/.test(s)
}

export function frameLayout(design: DesignState, size: number): FrameLayout {
  const { style, colour } = design.frame
  const label = clampLabel(design.frame.label)
  const bandH = label ? Math.round(size * 0.18) : 0
  const textColour = contrastRatio('#ffffff', colour) >= contrastRatio('#2b1d14', colour) ? '#ffffff' : '#2b1d14'
  const base = { label, fontSize: Math.round(bandH * 0.42), textColour, rtl: isRtlText(label) }

  if (style === 'box') {
    const pad = Math.round(size * 0.06)
    const width = size + pad * 2
    return {
      ...base,
      width,
      height: width + bandH,
      offset: pad,
      border: Math.max(1, Math.round(size * 0.016)),
      band: label ? { x: 0, y: width, w: width, h: bandH } : null,
    }
  }
  if (style === 'banner' && label) {
    const gap = Math.round(size * 0.03)
    return {
      ...base,
      width: size,
      height: size + gap + bandH,
      offset: 0,
      border: 0,
      band: { x: 0, y: size + gap, w: size, h: bandH },
    }
  }
  return { ...base, width: size, height: size, offset: 0, border: 0, band: null }
}

const XML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escapeXml = (s: string) => s.replace(/[&<>"']/g, (c) => XML_ESCAPES[c])

/** The children of the root <svg>, without the XML declaration or the root element itself. */
export function svgBody(svg: string): string {
  const open = svg.indexOf('<svg')
  const start = svg.indexOf('>', open) + 1
  const end = svg.lastIndexOf('</svg>')
  return svg.slice(start, end)
}

export type LabelMode = 'text' | 'omit' | { image: string }

/**
 * Wraps the code SVG from qr-code-styling in a frame with a call-to-action band.
 * label: 'text' writes an SVG <text> (SVG download); 'omit' leaves the band empty so a canvas can draw the
 * label with the page's own font (PNG); { image } places a pre-rendered label (PDF, where jsPDF's built-in
 * fonts cannot shape Arabic).
 */
export function composeFramedSvg(qrSvg: string, design: DesignState, size: number, opts: { label?: LabelMode } = {}): string {
  const l = frameLayout(design, size)
  if (design.frame.style === 'none' || (l.band === null && l.border === 0)) return qrSvg
  const mode = opts.label ?? 'text'
  const parts: string[] = []
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${l.width}" height="${l.height}" viewBox="0 0 ${l.width} ${l.height}">`)
  if (!design.transparent) parts.push(`<rect x="0" y="0" width="${l.width}" height="${l.height}" fill="${escapeXml(design.bg)}"/>`)
  parts.push(`<g transform="translate(${l.offset} ${l.offset})">${svgBody(qrSvg)}</g>`)
  if (l.border) {
    const h = l.border / 2
    parts.push(
      `<rect x="${h}" y="${h}" width="${l.width - l.border}" height="${l.height - l.border}" fill="none" stroke="${escapeXml(design.frame.colour)}" stroke-width="${l.border}"/>`,
    )
  }
  if (l.band) {
    const { x, y, w, h } = l.band
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${escapeXml(design.frame.colour)}"/>`)
    if (mode === 'text') {
      parts.push(
        `<text x="${x + w / 2}" y="${y + h / 2}" fill="${l.textColour}" font-family="${escapeXml(FRAME_FONT)}" font-size="${l.fontSize}" font-weight="600" text-anchor="middle" dominant-baseline="central"${l.rtl ? ' direction="rtl"' : ''}>${escapeXml(l.label)}</text>`,
      )
    } else if (typeof mode === 'object') {
      parts.push(`<image x="${x}" y="${y}" width="${w}" height="${h}" href="${mode.image}" xlink:href="${mode.image}"/>`)
    }
  }
  parts.push('</svg>')
  return parts.join('')
}
