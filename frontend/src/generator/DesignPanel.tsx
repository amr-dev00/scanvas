import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { useI18n } from '../i18n/i18n'
import { CORNER_DOT_TYPES, CORNER_SQUARE_TYPES, defaultDesign, DOT_TYPES, MAX_LABEL, MAX_LOGO, MAX_MARGIN, MIN_LOGO } from '../qr/design'
import type { DesignState, FrameStyle } from '../qr/design'
import { FRAME_PRESETS } from '../qr/frame'
import { DotShapeIcon } from '../components/Marks'

const LOGO_MAX_BYTES = 3 * 1024 * 1024
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp']

interface Props {
  design: DesignState
  onChange: (next: DesignState) => void
}

function Colour({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId()
  const [text, setText] = useState(value)
  const [prev, setPrev] = useState(value)
  if (prev !== value) {
    setPrev(value)
    setText(value)
  }
  return (
    <div className="colour">
      <input id={id} type="color" className="swatch" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} />
      <label htmlFor={`${id}-hex`} className="colour-label">
        {label}
      </label>
      <input
        id={`${id}-hex`}
        className="input colour-hex num"
        dir="ltr"
        spellCheck={false}
        maxLength={7}
        value={text}
        onChange={(e) => {
          const v = e.target.value.trim()
          setText(v)
          const hex = v.startsWith('#') ? v : `#${v}`
          if (/^#[0-9a-f]{6}$/i.test(hex)) onChange(hex.toLowerCase())
        }}
      />
    </div>
  )
}

function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  render,
  hideLabel = false,
}: {
  hideLabel?: boolean
  label: string
  options: readonly T[]
  value: T
  onChange: (v: T) => void
  render: (v: T) => ReactNode
}) {
  const id = useId()
  return (
    <div className="field">
      <p className={hideLabel ? 'sr-only' : 'field-label'} id={id}>
        {label}
      </p>
      <div className="tiles" role="radiogroup" aria-labelledby={id}>
        {options.map((o) => (
          <button key={o} type="button" role="radio" aria-checked={value === o} className="tile tile-sm" onClick={() => onChange(o)}>
            {render(o)}
          </button>
        ))}
      </div>
    </div>
  )
}

export function DesignPanel({ design, onChange }: Props) {
  const { t, locale } = useI18n()
  const [logoError, setLogoError] = useState<string | null>(null)
  const logoId = useId()
  const labelId = useId()
  const set = (patch: Partial<DesignState>) => onChange({ ...design, ...patch })
  const setFrame = (patch: Partial<DesignState['frame']>) => onChange({ ...design, frame: { ...design.frame, ...patch } })

  function onLogo(file: File | undefined) {
    setLogoError(null)
    if (!file) return
    if (!LOGO_TYPES.includes(file.type)) return setLogoError(t('design.logoType'))
    if (file.size > LOGO_MAX_BYTES) return setLogoError(t('design.logoTooBig'))
    const reader = new FileReader()
    reader.onload = () => set({ logo: String(reader.result) })
    reader.onerror = () => setLogoError(t('design.logoType'))
    reader.readAsDataURL(file)
  }

  const labelLength = Array.from(design.frame.label).length

  return (
    <div className="design-panel">
      <div className="design-group">
        <p className="design-legend">{t('design.colour')}</p>
        <Choice
          hideLabel
          label={t('design.colour')}
          options={['solid', 'gradient'] as const}
          value={design.fgMode}
          onChange={(fgMode) => set({ fgMode })}
          render={(m) => t(m === 'solid' ? 'design.solid' : 'design.gradient')}
        />
        <div className="colour-row">
          <Colour label={t('design.fg')} value={design.fg} onChange={(fg) => set({ fg })} />
          {design.fgMode === 'gradient' ? <Colour label={t('design.fg2')} value={design.fg2} onChange={(fg2) => set({ fg2 })} /> : null}
        </div>
      </div>

      <div className="design-group">
        <p className="design-legend">{t('design.bg')}</p>
        <div className="colour-row">
          {!design.transparent ? <Colour label={t('design.bg')} value={design.bg} onChange={(bg) => set({ bg })} /> : null}
          <label className="check-row">
            <input type="checkbox" className="check" checked={design.transparent} onChange={(e) => set({ transparent: e.target.checked })} />
            <span>{t('design.transparent')}</span>
          </label>
        </div>
      </div>

      <div className="design-group">
        <p className="design-legend">{t('design.dots')}</p>
        <div className="tiles" role="radiogroup" aria-label={t('design.dots')}>
          {DOT_TYPES.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={design.dotType === d} className="tile tile-sm tile-icon" onClick={() => set({ dotType: d })}>
              <DotShapeIcon shape={d} />
              {t(`dot.${d}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="design-group">
        <p className="design-legend">{t('design.corners')}</p>
        <Choice
          label={t('design.cornerSquare')}
          options={CORNER_SQUARE_TYPES}
          value={design.cornerSquareType}
          onChange={(cornerSquareType) => set({ cornerSquareType })}
          render={(c) => t(`corner.${c}`)}
        />
        <Choice
          label={t('design.cornerDot')}
          options={CORNER_DOT_TYPES}
          value={design.cornerDotType}
          onChange={(cornerDotType) => set({ cornerDotType })}
          render={(c) => t(`corner.${c}`)}
        />
        <Colour label={t('design.cornerColour')} value={design.cornerColour} onChange={(cornerColour) => set({ cornerColour })} />
      </div>

      <div className="design-group">
        <p className="design-legend">{t('design.logo')}</p>
        <div className="logo-row">
          {design.logo ? <img src={design.logo} alt="" className="logo-thumb" /> : null}
          <label htmlFor={logoId} className="btn">
            {design.logo ? t('design.logoReplace') : t('design.logoUpload')}
          </label>
          <input
            id={logoId}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => {
              onLogo(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          {design.logo ? (
            <button type="button" className="btn btn-quiet" onClick={() => set({ logo: null })}>
              {t('design.logoRemove')}
            </button>
          ) : null}
        </div>
        {logoError ? (
          <p className="field-error" role="alert">
            {logoError}
          </p>
        ) : null}
        {design.logo ? (
          <label className="field">
            <span className="field-label">
              {t('design.logoSize')} <span className="num muted">{Math.round(design.logoSize * 100)}%</span>
            </span>
            <input
              type="range"
              className="range"
              min={MIN_LOGO}
              max={MAX_LOGO}
              step={0.01}
              value={design.logoSize}
              onChange={(e) => set({ logoSize: Number(e.target.value) })}
            />
          </label>
        ) : null}
        <p className="field-hint">{t('design.logoHint')}</p>
      </div>

      <div className="design-group">
        <p className="design-legend">{t('design.margin')}</p>
        <input
          type="range"
          className="range"
          aria-label={t('design.margin')}
          min={0}
          max={MAX_MARGIN}
          step={0.01}
          value={design.margin}
          onChange={(e) => set({ margin: Number(e.target.value) })}
        />
      </div>

      <div className="design-group">
        <p className="design-legend">{t('design.frame')}</p>
        <Choice<FrameStyle>
          hideLabel
          label={t('design.frame')}
          options={['none', 'box', 'banner']}
          value={design.frame.style}
          onChange={(style) => setFrame({ style, label: style !== 'none' && !design.frame.label ? FRAME_PRESETS[locale][0] : design.frame.label })}
          render={(s) => t(`frame.${s}`)}
        />
        {design.frame.style !== 'none' ? (
          <>
            <div className="field">
              <label className="field-label" htmlFor={labelId}>
                {t('design.label')}
              </label>
              <input
                id={labelId}
                className="input"
                value={design.frame.label}
                aria-describedby={`${labelId}-count`}
                onChange={(e) => setFrame({ label: Array.from(e.target.value).slice(0, MAX_LABEL).join('') })}
              />
              <p id={`${labelId}-count`} className="field-hint num">
                {t('f.count', { n: labelLength, max: MAX_LABEL })}
              </p>
            </div>
            <div className="field">
              <p className="field-label">{t('design.labelPresets')}</p>
              <div className="tiles">
                {[...FRAME_PRESETS[locale], ...FRAME_PRESETS[locale === 'ar' ? 'en' : 'ar']].map((p) => (
                  <button
                    key={p}
                    type="button"
                    className="tile tile-sm"
                    aria-pressed={design.frame.label === p}
                    lang={/[؀-ۿ]/.test(p) ? 'ar' : 'en'}
                    onClick={() => setFrame({ label: p })}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <Colour label={t('design.frameColour')} value={design.frame.colour} onChange={(colour) => setFrame({ colour })} />
          </>
        ) : null}
      </div>

      <div className="design-group">
        <button type="button" className="btn btn-quiet" onClick={() => onChange(defaultDesign)}>
          {t('design.reset')}
        </button>
      </div>
    </div>
  )
}
