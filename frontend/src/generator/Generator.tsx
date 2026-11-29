import { useId, useMemo, useState } from 'react'
import { useI18n } from '../i18n/i18n'
import { emptyContent, encode } from '../qr/encode'
import { scannability } from '../qr/contrast'
import { defaultDesign } from '../qr/design'
import type { DesignState } from '../qr/design'
import { QR_TYPES } from '../qr/types'
import type { ContentByType, QrType } from '../qr/types'
import { ChevronIcon } from '../components/Marks'
import { TypeChips } from './TypeChips'
import { ContentForm } from './ContentForm'
import { LatticePanel } from './LatticePanel'
import { DesignPanel } from './DesignPanel'
import { Downloads } from './Downloads'
import { EditableSwitch } from './EditableSwitch'

const allEmpty = () => Object.fromEntries(QR_TYPES.map((t) => [t, emptyContent(t)])) as unknown as ContentByType

export function Generator() {
  const { t } = useI18n()
  const [type, setType] = useState<QrType>('website')
  const [contents, setContents] = useState<ContentByType>(allEmpty)
  const [design, setDesign] = useState<DesignState>(defaultDesign)
  const [styling, setStyling] = useState(false)
  const designId = useId()

  const data = useMemo(() => encode(type, contents[type]), [type, contents])
  const scan = useMemo(() => scannability(design), [design])

  const statusText = !data
    ? t('panel.empty')
    : !scan.ok
      ? scan.reasons.includes('inverted')
        ? t('scan.inverted')
        : t('scan.lowContrast', { ratio: scan.ratio })
      : t('scan.ok', { ratio: scan.ratio })

  return (
    <section className="generator wrap" aria-labelledby="gen-title">
      <div className="gen-intro">
        <h1 id="gen-title" className="display">
          {t('home.title')}
        </h1>
        <p className="lede">{t('home.lede')}</p>
      </div>

      <div className="gen-form">
        <TypeChips value={type} onChange={setType} />
        <ContentForm type={type} value={contents[type]} onChange={(v) => setContents((c) => ({ ...c, [type]: v }))} />
      </div>

      <div className="gen-download">
        <Downloads data={data} design={design} name={`scanvas-${type}`} />
      </div>

      {type === 'website' ? (
        <div className="gen-edit">
          <EditableSwitch content={contents.website} design={design} />
        </div>
      ) : null}

      <div className="gen-panel">
        <LatticePanel data={data} design={design} />
        <p className="status gen-status" data-tone={!data ? undefined : scan.ok ? 'ok' : 'warn'} aria-live="polite">
          <span>{statusText}</span>
        </p>
        <div className="gen-design">
        <button
          type="button"
          className="btn design-toggle"
          aria-expanded={styling}
          aria-controls={designId}
          onClick={() => setStyling((s) => !s)}
        >
          {styling ? t('design.close') : t('design.open')}
          <ChevronIcon open={styling} />
        </button>
        <div id={designId} hidden={!styling}>
            {styling ? <DesignPanel design={design} onChange={setDesign} /> : null}
          </div>
        </div>
      </div>
    </section>
  )
}
