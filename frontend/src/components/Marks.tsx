/** Authored marks. One stroke weight (1.5 at 20px), square caps: the lattice's own geometry. */

interface IconProps {
  size?: number
  className?: string
}

/** Brand mark: a 3×3 lattice with two lit cells, the code's corner finder abstracted. */
export function LatticeMark({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect width="24" height="24" fill="#2b1d14" />
      <g fill="#f1e3c6">
        <rect x="3" y="3" width="5" height="5" />
        <rect x="9.5" y="3" width="5" height="5" />
        <rect x="16" y="3" width="5" height="5" />
        <rect x="3" y="9.5" width="5" height="5" />
        <rect x="3" y="16" width="5" height="5" />
        <rect x="9.5" y="16" width="5" height="5" />
      </g>
      <rect x="16" y="9.5" width="5" height="5" fill="#c8873a" />
      <rect x="16" y="16" width="5" height="5" fill="#c8873a" />
    </svg>
  )
}

export function DownloadIcon({ size = 20, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true" className={className}>
      <path d="M10 3v10M5.5 8.5 10 13l4.5-4.5M4 16.5h12" />
    </svg>
  )
}

export function ChevronIcon({ size = 16, open = false, className }: IconProps & { open?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
      aria-hidden="true"
      className={className}
      style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 180ms cubic-bezier(0.16,1,0.3,1)' }}
    >
      <path d="M3.5 6 8 10.5 12.5 6" />
    </svg>
  )
}

export function ArrowIcon({ size = 18, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true" className={`flip-rtl ${className ?? ''}`}>
      <path d="M3 9h11M10 5l4 4-4 4" />
    </svg>
  )
}

/** Small previews of the dot shapes, drawn as 3×3 cells. */
export function DotShapeIcon({ shape }: { shape: string }) {
  const cells = [
    [0, 0], [1, 0], [0, 1], [2, 1], [1, 2], [2, 2],
  ]
  const s = 5
  return (
    <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
      {cells.map(([x, y]) => {
        const px = 1 + x * s
        const py = 1 + y * s
        if (shape === 'dots') return <circle key={`${x}${y}`} cx={px + 2} cy={py + 2} r={2} />
        const rx = shape === 'rounded' ? 1.2 : shape === 'extra-rounded' ? 2 : 0
        if (shape === 'classy' || shape === 'classy-rounded') {
          const r = shape === 'classy-rounded' ? 1.6 : 0
          return <path key={`${x}${y}`} d={`M${px} ${py}h${4 - r}${r ? `a${r} ${r} 0 0 1 ${r} ${r}` : ''}v${4 - r}h-4z`} />
        }
        return <rect key={`${x}${y}`} x={px} y={py} width={4} height={4} rx={rx} />
      })}
    </svg>
  )
}
