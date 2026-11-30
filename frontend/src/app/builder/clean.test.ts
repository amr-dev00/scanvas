import { describe, expect, it } from 'vitest'
import { cleanData } from './clean'
import { SCHEMAS } from './schema'

describe('cleanData', () => {
  it('drops untouched rows so the remaining rows keep matching the screen', () => {
    expect(cleanData(SCHEMAS.vcard, { name: 'Mona', company: '  ', phones: ['', 'bad', '  '], social: [{ network: 'facebook' }, { network: 'x', url: 'nope' }] }))
      .toEqual({ name: 'Mona', phones: ['bad'], social: [{ network: 'x', url: 'nope' }] })
  })

  it('keeps a cash method with no note, drops other empty methods, and removes fields of another kind', () => {
    expect(cleanData(SCHEMAS.payment, {
      businessName: 'Shop',
      methods: [{ kind: 'wallet', provider: 'vodafone' }, { kind: 'cash' }, { kind: 'wallet', provider: 'we', number: '010', address: 'old' }],
      branches: [{ name: '' }],
    })).toEqual({ businessName: 'Shop', methods: [{ kind: 'cash' }, { kind: 'wallet', provider: 'we', number: '010' }] })
  })

  it('ignores fields that are not in the schema', () => {
    expect(cleanData(SCHEMAS.website_dynamic, { url: 'https://a.com', extra: 1 })).toEqual({ url: 'https://a.com' })
  })
})
