import { useEffect, useMemo, useRef, useState } from 'react'
import QRCodeStyling from 'qr-code-styling'
import qrcode from 'qrcode-generator'
import { useI18n } from '../i18n/i18n'
import { effectiveEc, toByteString, toQrOptions } from '../qr/design'
import type { DesignState } from '../qr/design'
import { composeFramedSvg, frameLayout } from '../qr/frame'

const RENDER = 960
const PLACEHOLDER_N = 25
const SWEEP_MS = 760
const CELL = 0.84

interface Matrix {
  n: number
  dark: (r: number, c: number) => boolean
}

type InternalQr = { getModuleCount(): number; isDark(r: number, c: number): boolean }

/** The real module matrix: read from qr-code-styling's own encoder so the lattice matches the code exactly. */
function readMatrix(instance: QRCodeStyling | null, data: string, design: DesignState): Matrix | null {
  if (!data) return null
  const internal = (instance as unknown as { _qr?: InternalQr } | null)?._qr
  if (internal) {
    return { n: internal.getModuleCount(), dark: (r, c) => internal.isDark(r, c) }
  }
  try {
    const q = qrcode(0, effectiveEc(design))
    q.addData(toByteString(data), 'Byte')
    q.make()
    return { n: q.getModuleCount(), dark: (r, c) => q.isDark(r, c) }
  } catch {
    return null
  }
}

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

const inFinder = (r: number, c: number, n: number) => {
  const box = (r0: number, c0: number) => r >= r0 && r < r0 + 7 && c >= c0 && c < c0 + 7
  return box(0, 0) || box(0, n - 7) || box(n - 7, 0)
}

/**
 * The preview. Before anything is typed it is an unlit walnut lattice. On the first keystroke the cells
 * light along a diagonal sweep into the actual module pattern, then the lattice lifts away and leaves the
 * styled code underneath. Later edits update the code directly.
 */
export function LatticePanel({ data, design }: { data: string; design: DesignState }) {
  const { t } = useI18n()
  const mountRef = useRef<HTMLDivElement>(null)
  const qrRef = useRef<QRCodeStyling | null>(null)
  const shapeKey = useRef('')
  const [matrix, setMatrix] = useState<Matrix | null>(null)
  const [phase, setPhase] = useState<'unlit' | 'lighting' | 'live'>('unlit')
  const [lit, setLit] = useState(false)

  // Draw or update the styled code.
  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    if (!data) {
      setMatrix(null)
      return
    }
    const opts = toQrOptions(design, data, RENDER)
    const key = `${design.fgMode}|${design.logo ? 1 : 0}|${design.transparent ? 1 : 0}`
    if (!qrRef.current || shapeKey.current !== key) {
      mount.replaceChildren()
      qrRef.current = new QRCodeStyling(opts)
      qrRef.current.append(mount)
      shapeKey.current = key
    } else {
      qrRef.current.update(opts)
    }
    setMatrix(readMatrix(qrRef.current, data, design))
  }, [data, design])

  // Phase changes: empty → unlit; first content → lighting sweep → live.
  useEffect(() => {
    if (!data) {
      setPhase('unlit')
      setLit(false)
      return
    }
    if (phase === 'unlit') setPhase(reducedMotion() ? 'live' : 'lighting')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  useEffect(() => {
    if (phase !== 'lighting') return
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setLit(true)))
    const done = window.setTimeout(() => setPhase('live'), SWEEP_MS + 420)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(done)
    }
  }, [phase])

  const n = matrix?.n ?? PLACEHOLDER_N
  const marginFrac = data ? Math.min(design.margin, 0.1) : 0.04
  const total = n / (1 - 2 * marginFrac)
  const off = marginFrac * total
  const lightColour = design.transparent ? '#ffffff' : design.bg

  const cells = useMemo(() => {
    const out: { r: number; c: number; dark: boolean; finder: boolean }[] = []
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        out.push({ r, c, dark: matrix ? matrix.dark(r, c) : false, finder: inFinder(r, c, n) })
      }
    }
    return out
  }, [n, matrix])

  const overlayVisible = phase !== 'live'

  // The frame and its label, drawn by the same function the downloads use; the code sits in its slot.
  const layout = frameLayout(design, 100)
  const framed = Boolean(data) && design.frame.style !== 'none' && (layout.band !== null || layout.border > 0)
  const frameArt = useMemo(
    () => (framed ? composeFramedSvg('<svg></svg>', design, 100).replace('<svg ', '<svg preserveAspectRatio="none" ') : ''),
    [framed, design],
  )
  const slot = framed
    ? {
        left: `${(layout.offset / layout.width) * 100}%`,
        top: `${(layout.offset / layout.height) * 100}%`,
        width: `${(100 / layout.width) * 100}%`,
        height: `${(100 / layout.height) * 100}%`,
      }
    : { left: 0, top: 0, width: '100%', height: '100%' }

  return (
    <div className="panel-stage">
      <svg className="panel-light" aria-hidden="true" data-lit={phase !== 'unlit'}>
        <defs>
          <pattern id="honey-light" width="4%" height="4%" patternUnits="userSpaceOnUse" viewBox="0 0 10 10" preserveAspectRatio="none">
            <rect x="1.2" y="1.2" width="7.6" height="7.6" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#honey-light)" />
      </svg>
      <div className="panel" role="img" aria-label={data ? `${t('panel.label')}: ${t('panel.ready')}` : `${t('panel.label')}: ${t('panel.empty')}`}>
        <div className="panel-face">
          <div
            className="frame-box"
            style={{
              aspectRatio: framed ? `${layout.width} / ${layout.height}` : '1 / 1',
              background: data && !framed ? (design.transparent ? 'transparent' : design.bg) : undefined,
            }}
          >
            {framed ? <div className="frame-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: frameArt }} /> : null}
            <div className="qr-slot" style={slot}>
              <div ref={mountRef} className="qr-mount" aria-hidden="true" style={{ visibility: data ? 'visible' : 'hidden' }} />
              <svg
                className="panel-cells"
                viewBox={`${-off} ${-off} ${total} ${total}`}
                aria-hidden="true"
                style={{ opacity: overlayVisible ? 1 : 0, pointerEvents: 'none' }}
              >
                <rect x={-off} y={-off} width={total} height={total} fill="#2b1d14" />
                {cells.map(({ r, c, dark, finder }) => {
                  const on = phase !== 'unlit' && lit
                  const fill = on ? (dark ? design.fg : lightColour) : finder && !data ? '#5a3c21' : '#3d2a1d'
                  const delay = on ? Math.round(((r + c) / (2 * n)) * SWEEP_MS) : 0
                  return (
                    <rect
                      key={`${r}-${c}`}
                      x={c + (1 - CELL) / 2}
                      y={r + (1 - CELL) / 2}
                      width={CELL}
                      height={CELL}
                      fill={fill}
                      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
                    />
                  )
                })}
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
