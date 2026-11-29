import { validateStyle } from './style';

describe('style', () => {
  it('accepts a small object as is', () => {
    expect(validateStyle({ dots: 'rounded', fg: '#000000' })).toEqual({ value: { dots: 'rounded', fg: '#000000' }, errors: {}, uploads: [] });
  });

  it('rejects anything that is not a plain object', () => {
    for (const value of [null, 'x', [1], 5, undefined]) expect(validateStyle(value).errors).toEqual({ style: 'invalid' });
  });

  it('rejects more than 8 KB', () => {
    expect(validateStyle({ a: 'x'.repeat(8000) }).errors).toEqual({});
    expect(validateStyle({ a: 'x'.repeat(8200) }).errors).toEqual({ style: 'too_large' });
  });
});
