import { DEFAULT_THEME, isHostedType } from '../../lib/codes'
import type { Code, CodeType, Theme } from '../../lib/codes'
import { fromApiContent } from '../../lib/content'
import { parseDesign } from '../../lib/style'
import { defaultDesign } from '../../qr/design'
import type { DesignState } from '../../qr/design'
import { emptyContent } from '../../qr/encode'
import type { AnyContent, QrType } from '../../qr/types'
import type { PageData } from '../builder/clean'

/** Everything the editor can change. `content` is used by fixed codes, `data` and `theme` by editable pages. */
export interface Draft {
  name: string
  content: AnyContent
  data: PageData
  theme: Theme
  design: DesignState
  hideFooter: boolean
}

const staticType = (type: CodeType): QrType => (isHostedType(type) ? 'website' : type)

export function newDraft(type: CodeType, name: string): Draft {
  return {
    name,
    content: emptyContent(staticType(type)),
    data: {},
    theme: DEFAULT_THEME,
    design: defaultDesign,
    hideFooter: false,
  }
}

export function draftFromCode(code: Code): Draft {
  return {
    name: code.name,
    content: isHostedType(code.type) ? emptyContent('website') : fromApiContent(code.type, code.content),
    data: code.page?.data ?? {},
    theme: code.page?.theme ?? DEFAULT_THEME,
    design: parseDesign(code.style),
    hideFooter: code.hideFooter,
  }
}

export const sameDraft = (a: Draft, b: Draft): boolean => JSON.stringify(a) === JSON.stringify(b)
