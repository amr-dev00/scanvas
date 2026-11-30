import { useId, useMemo, useState } from 'react'
import { useI18n } from '../i18n/i18n'
import { useAuth } from '../lib/auth'
import { emptyContent, encode } from '../qr/encode'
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
import { ScanStatus } from './ScanStatus'
import { EditableSwitch } from './EditableSwitch'
import { SaveCode } from './SaveCode'

const allEmpty = () => Object.fromEntries(QR_TYPES.map((t) => [t, emptyContent(t)])) as unknown as ContentByType

export function Generator() {
  const { t } = useI18n()
  const { user } = useAuth()
  const [type, setType] = useState<QrType>('website')
  const [contents, setContents] = useState<ContentByType>(allEmpty)
  const [design, setDesign] = useState<DesignState>(defaultDesign)
  const [styling, setStyling] = useState(false)
  const designId = useId()

  const data = useMemo(() => encode(type, contents[type]), [type, contents])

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
        {user ? <SaveCode type={type} content={contents[type]} design={design} ready={Boolean(data)} /> : null}
      </div>

      {type === 'website' ? (
        <div className="gen-edit">
          <EditableSwitch content={contents.website} design={design} />
        </div>
      ) : null}

      <div className="gen-panel">
        <LatticePanel data={data} design={design} />
        <ScanStatus data={data} design={design} />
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
