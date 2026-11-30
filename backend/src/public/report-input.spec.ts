import { parseReport } from './report-input';

describe('parseReport', () => {
  it('accepts a known reason with optional details', () => {
    expect(parseReport({ reason: 'scam', details: '  Fake bank page ' })).toEqual({ reason: 'scam', details: 'Fake bank page' });
    expect(parseReport({ reason: 'other' })).toEqual({ reason: 'other', details: null });
  });

  it('rejects an unknown or missing reason', () => {
    expect(parseReport({ reason: 'spam' })).toBeNull();
    expect(parseReport({ reason: ['scam'] })).toBeNull();
    expect(parseReport({})).toBeNull();
    expect(parseReport(undefined)).toBeNull();
  });

  it('caps details at 1000 characters and ignores non-text details', () => {
    expect(parseReport({ reason: 'scam', details: 'x'.repeat(1500) })!.details).toHaveLength(1000);
    expect(parseReport({ reason: 'scam', details: ['a', 'b'] })!.details).toBeNull();
  });
});
