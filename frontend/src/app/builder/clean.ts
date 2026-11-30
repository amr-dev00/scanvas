import { METHOD_FIELDS } from './schema'
import type { FieldSpec, MethodKind } from './schema'

export type PageData = Record<string, unknown>

const filled = (v: unknown): boolean => (typeof v === 'string' ? v.trim() !== '' : v !== undefined && v !== null)
const rows = (v: unknown): PageData[] => (Array.isArray(v) ? (v as PageData[]) : [])

/** A row is blank when nothing was typed in it; a preselected network, provider or method kind does not count. */
function blankRow(fields: FieldSpec[], row: PageData): boolean {
  return fields.every((f) => f.kind === 'select' || !filled(row[f.name]))
}

function hasDetails(row: PageData): boolean {
  // "Cash" needs no details: choosing it is the information.
  if (row.kind === 'cash') return true
  const fields = METHOD_FIELDS[row.kind as MethodKind]
  return !fields || !blankRow(fields, row)
}

/**
 * Removes empty values and untouched rows. The editor puts the result back on screen before sending it,
 * so the row numbers in server errors match the rows the person sees.
 */
export function cleanData(fields: FieldSpec[], data: PageData): PageData {
  const out: PageData = {}
  for (const f of fields) {
    const v = data[f.name]
    let next: unknown = v
    if (f.kind === 'strings') next = (Array.isArray(v) ? v : []).filter(filled)
    else if (f.kind === 'gallery') next = Array.isArray(v) ? v : []
    else if (f.kind === 'group') next = rows(v).filter((r) => !blankRow(f.item, r)).map((r) => cleanData(f.item, r))
    else if (f.kind === 'methods')
      next = rows(v)
        .filter(hasDetails)
        .map((r) => ({ kind: r.kind, ...cleanData(METHOD_FIELDS[r.kind as MethodKind] ?? [], r) }))
    if (Array.isArray(next) ? next.length > 0 : filled(next)) out[f.name] = next
  }
  return out
}

/** Values for a new row's dropdowns: what the person sees selected must also be what is saved. */
export function selectDefaults(fields: FieldSpec[], row: PageData = {}): PageData {
  const out = { ...row }
  for (const f of fields) if (f.kind === 'select' && !filled(out[f.name])) out[f.name] = f.options[0]
  return out
}

/** Every path the form can put a message next to, for the rows now on screen. */
export function fieldPaths(fields: FieldSpec[], data: PageData, prefix = ''): string[] {
  const out: string[] = []
  for (const f of fields) {
    const path = prefix + f.name
    out.push(path)
    const v = data[f.name]
    const list = Array.isArray(v) ? v : []
    list.forEach((item, i) => {
      const row = `${path}.${i}`
      if (f.kind === 'strings' || f.kind === 'gallery') out.push(row)
      else if (f.kind === 'group') out.push(...fieldPaths(f.item, item as PageData, `${row}.`))
      else if (f.kind === 'methods') {
        const kind = (item as PageData).kind as MethodKind
        out.push(`${row}.kind`, ...fieldPaths(METHOD_FIELDS[kind] ?? [], item as PageData, `${row}.`))
      }
    })
  }
  return out
}
