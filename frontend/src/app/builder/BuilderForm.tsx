import { useId } from 'react'
import { TextAreaField, TextField } from '../../components/Field'
import { useI18n } from '../../i18n/i18n'
import type { MessageKey } from '../../i18n/i18n'
import { valMessage } from '../../lib/errors'
import { selectDefaults } from './clean'
import type { PageData } from './clean'
import { METHOD_FIELDS, METHOD_KINDS } from './schema'
import type { FieldSpec, MethodKind } from './schema'
import { UploadField } from './UploadField'

interface Props {
  fields: FieldSpec[]
  data: PageData
  onChange: (next: PageData) => void
  /** Keys are relative to page.data, e.g. "methods.0.number"; values are the server's codes. */
  errors: Record<string, string>
  onBusy?: (delta: 1 | -1) => void
  /** Rows were added, removed or moved, so numbered errors no longer point at the right rows. */
  onRowsChange?: () => void
}

type Shared = Pick<Props, 'errors' | 'onBusy' | 'onRowsChange'>

const BRANDS: Record<string, string> = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  x: 'X',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
  snapchat: 'Snapchat',
  telegram: 'Telegram',
  whatsapp: 'WhatsApp',
}

const asRows = (v: unknown): PageData[] => (Array.isArray(v) ? (v as PageData[]) : [])
const asStrings = (v: unknown): string[] => (Array.isArray(v) ? (v as string[]) : [])
const asString = (v: unknown): string => (typeof v === 'string' ? v : '')

function moved<T>(list: T[], from: number, to: number): T[] {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

export function BuilderForm({ fields, data, onChange, ...shared }: Props) {
  return <Fields fields={fields} data={data} onChange={onChange} prefix="" {...shared} />
}

function Fields({ fields, data, onChange, prefix, ...shared }: Props & { prefix: string }) {
  return (
    <div className="form-stack">
      {fields.map((field) => (
        <Field
          key={field.name}
          field={field}
          path={prefix + field.name}
          value={data[field.name]}
          onValue={(value) => onChange({ ...data, [field.name]: value })}
          {...shared}
        />
      ))}
    </div>
  )
}

function Select({ label, value, options, error, onChange }: {
  label: string
  value: string
  options: { value: string; label: string }[]
  error?: string
  onChange: (value: string) => void
}) {
  const id = useId()
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="input"
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error ? (
        <p id={`${id}-err`} className="field-error">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function RowButtons({ what, n, count, onMove, onRemove }: {
  what: string
  n: number
  count: number
  onMove?: (to: number) => void
  onRemove: () => void
}) {
  const { t } = useI18n()
  const index = n - 1
  return (
    <div className="row-buttons">
      {onMove ? (
        <>
          <button type="button" className="btn btn-sm" disabled={index === 0} aria-label={t('pb.moveUpNamed', { what, n })} onClick={() => onMove(index - 1)}>
            {t('pb.moveUp')}
          </button>
          <button type="button" className="btn btn-sm" disabled={n === count} aria-label={t('pb.moveDownNamed', { what, n })} onClick={() => onMove(index + 1)}>
            {t('pb.moveDown')}
          </button>
        </>
      ) : null}
      <button type="button" className="btn btn-sm btn-quiet" aria-label={t('pb.removeRow', { what, n })} onClick={onRemove}>
        {t('upload.remove')}
      </button>
    </div>
  )
}

function Field({ field, path, value, onValue, ...shared }: Shared & {
  field: FieldSpec
  path: string
  value: unknown
  onValue: (value: unknown) => void
}) {
  const { t, has } = useI18n()
  const { errors, onBusy, onRowsChange } = shared
  const errorAt = (key: string) => (errors[key] ? valMessage(errors[key], t, has) : undefined)
  const error = errorAt(path)
  const label = t(field.label)

  const change = (next: unknown[]) => {
    onRowsChange?.()
    onValue(next)
  }

  const listError = error ? <p className="field-error">{error}</p> : null

  const addButton = (key: MessageKey, count: number, max: number, add: () => void) => (
    <button
      type="button"
      className="btn add-row"
      disabled={count >= max}
      // A list-wide error has no input of its own: focus lands here.
      data-invalid={error ? true : undefined}
      onClick={add}
    >
      {t(key)}
    </button>
  )

  switch (field.kind) {
    case 'text':
    case 'url':
    case 'tel': {
      const ltr = field.kind !== 'text'
      return (
        <TextField
          label={field.required ? <Required label={label} /> : label}
          aria-label={label}
          aria-required={field.required}
          dir={ltr ? 'ltr' : 'auto'}
          type={field.kind === 'tel' ? 'tel' : 'text'}
          inputMode={field.kind === 'url' ? 'url' : undefined}
          autoCapitalize={ltr ? 'off' : undefined}
          spellCheck={ltr ? false : undefined}
          maxLength={field.max}
          hint={field.hint ? t(field.hint) : undefined}
          error={error}
          value={asString(value)}
          onChange={(e) => onValue(e.target.value)}
        />
      )
    }
    case 'textarea':
      return (
        <TextAreaField
          label={label}
          dir="auto"
          rows={3}
          maxLength={field.max}
          error={error}
          value={asString(value)}
          onChange={(e) => onValue(e.target.value)}
        />
      )
    case 'select':
      return (
        <Select
          label={label}
          error={error}
          value={asString(value) || field.options[0]}
          options={field.options.map((o) => ({
            value: o,
            label: has(`${field.optionPrefix}.${o}`) ? t(`${field.optionPrefix}.${o}` as MessageKey) : (BRANDS[o] ?? o),
          }))}
          onChange={onValue}
        />
      )
    case 'upload':
      return (
        <UploadField
          label={label}
          accept={field.accept}
          required={field.required}
          value={asString(value) || undefined}
          error={error}
          onChange={onValue}
          onBusy={onBusy}
        />
      )
    case 'gallery': {
      const ids = asStrings(value)
      return (
        <fieldset className="pb-list">
          <legend className="field-label">{label}</legend>
          {listError}
          <ol className="pb-gallery">
            {ids.map((id, i) => (
              <li key={id}>
                <img src={`/s-assets/u/${id}`} alt={t('pb.rowLabel', { what: label, n: i + 1 })} className="gallery-thumb" />
                {errorAt(`${path}.${i}`) ? <p className="field-error">{errorAt(`${path}.${i}`)}</p> : null}
                <RowButtons
                  what={label}
                  n={i + 1}
                  count={ids.length}
                  onMove={(to) => change(moved(ids, i, to))}
                  onRemove={() => change(ids.filter((_, j) => j !== i))}
                />
              </li>
            ))}
          </ol>
          {ids.length < field.max ? (
            <UploadField
              label={t('pb.addPicture')}
              accept="image"
              value={undefined}
              onChange={(id) => {
                if (id && !ids.includes(id)) change([...ids, id])
              }}
              onBusy={onBusy}
            />
          ) : null}
        </fieldset>
      )
    }
    case 'strings': {
      const list = asStrings(value)
      return (
        <fieldset className="pb-list">
          <legend className="field-label">{label}</legend>
          {listError}
          {list.map((item, i) => (
            <div className="pb-inline-row" key={i}>
              <TextField
                label={t('pb.rowLabel', { what: label, n: i + 1 })}
                dir="ltr"
                type={field.input}
                autoCapitalize="off"
                spellCheck={false}
                maxLength={field.itemMax}
                error={errorAt(`${path}.${i}`)}
                value={item}
                onChange={(e) => onValue(list.map((x, j) => (j === i ? e.target.value : x)))}
              />
              <RowButtons what={label} n={i + 1} count={list.length} onRemove={() => change(list.filter((_, j) => j !== i))} />
            </div>
          ))}
          {addButton(field.add, list.length, field.max, () => change([...list, '']))}
        </fieldset>
      )
    }
    case 'group':
    case 'methods': {
      const list = asRows(value)
      const setRow = (i: number, row: PageData) => onValue(list.map((x, j) => (j === i ? row : x)))
      return (
        <fieldset className="pb-list">
          <legend className="field-label">{label}</legend>
          {listError}
          {list.map((row, i) => (
            <fieldset className="pb-row" key={i}>
              <legend className="muted">{t('pb.rowLabel', { what: label, n: i + 1 })}</legend>
              {field.kind === 'methods' ? (
                <Select
                  label={t('pb.methodKind')}
                  error={errorAt(`${path}.${i}.kind`)}
                  value={asString(row.kind)}
                  options={METHOD_KINDS.map((kind) => ({ value: kind, label: t(`method.${kind}`) }))}
                  onChange={(kind) => {
                    onRowsChange?.()
                    setRow(i, selectDefaults(METHOD_FIELDS[kind as MethodKind], { ...row, kind }))
                  }}
                />
              ) : null}
              <Fields
                fields={field.kind === 'group' ? field.item : (METHOD_FIELDS[row.kind as MethodKind] ?? [])}
                data={row}
                prefix={`${path}.${i}.`}
                onChange={(next) => setRow(i, next)}
                {...shared}
              />
              <RowButtons
                what={label}
                n={i + 1}
                count={list.length}
                onMove={(to) => change(moved(list, i, to))}
                onRemove={() => change(list.filter((_, j) => j !== i))}
              />
            </fieldset>
          ))}
          {addButton(field.add, list.length, field.max, () =>
            change([...list, field.kind === 'methods' ? { kind: METHOD_KINDS[0] } : selectDefaults(field.item)]),
          )}
        </fieldset>
      )
    }
  }
}

/** The visible label of a required field; the input keeps the plain label as its name. */
function Required({ label }: { label: string }) {
  const { t } = useI18n()
  return (
    <>
      {label}
      <span className="muted"> · {t('pb.required')}</span>
    </>
  )
}
